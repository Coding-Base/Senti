"""
Billing & Credit Engine Models
==============================
Core database schema for Senti's subscription, credit, top-up, and anti-abuse system.

Security invariants:
  - Every credit mutation uses SELECT FOR UPDATE via the wallet service.
  - PaymentTransaction.reference has a UNIQUE constraint for idempotency.
  - Sensitive Paystack fields are AES-256/Fernet encrypted at rest.
  - CreditLedger is append-only (no updates/deletes in application code).
"""

from decimal import Decimal, ROUND_HALF_UP
import ipaddress
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone


# ─────────────────────────────────────────────────────────────────────────────
# SUBSCRIPTION PLANS (Admin-managed, seeded via management command)
# ─────────────────────────────────────────────────────────────────────────────

class SubscriptionPlan(models.Model):
    """
    Defines a billing plan tier (Free Trial, Pro, Premium, Enterprise).
    Admin-editable via the Admin Plans dashboard. Synced to Paystack plan codes.
    """
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, unique=True, db_index=True)
    description = models.TextField(blank=True, default='')

    # Pricing — NGN is the active launch currency; USD stored for future use
    price_ngn = models.DecimalField(
        max_digits=12, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text='Monthly price in Nigerian Naira.'
    )
    price_usd = models.DecimalField(
        max_digits=10, decimal_places=2, default=0,
        validators=[MinValueValidator(Decimal('0.00'))],
        help_text='Monthly price in US Dollars (future use).'
    )
    currency = models.CharField(
        max_length=3, default='NGN',
        help_text='Active billing currency ISO-4217 code.'
    )

    credits_per_cycle = models.PositiveIntegerField(
        default=0,
        help_text='Number of credits granted per billing cycle.'
    )
    cycle_days = models.PositiveIntegerField(
        default=30,
        help_text='Billing cycle length in days.'
    )

    is_free_trial = models.BooleanField(
        default=False,
        help_text='If True, this plan is the one-time free trial (auto-assigned on email verification).'
    )
    is_active = models.BooleanField(
        default=True,
        help_text='Only active plans are shown to users.'
    )
    is_archived = models.BooleanField(
        default=False,
        help_text='Archived plans are hidden but kept for existing subscribers.'
    )

    # Paystack integration
    paystack_plan_code = models.CharField(
        max_length=100, blank=True, default='',
        help_text='Paystack plan code (synced via admin action).'
    )

    sort_order = models.PositiveIntegerField(
        default=0,
        help_text='Display order on pricing pages (ascending).'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['sort_order', 'price_ngn']
        indexes = [
            models.Index(fields=['is_active', 'is_archived'], name='idx_plan_active_archived'),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(price_ngn__gte=0) & Q(price_usd__gte=0),
                name='chk_plan_prices_non_negative',
            ),
        ]

    def __str__(self):
        return f"{self.name} — ₦{self.price_ngn:,.2f}/mo ({self.credits_per_cycle} credits)"

    @property
    def price_kobo(self):
        """Price in kobo (Paystack subunit). 1 NGN = 100 kobo."""
        return int((Decimal(str(self.price_ngn)) * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))


# ─────────────────────────────────────────────────────────────────────────────
# CREDIT TOP-UP CONFIGURATION (Admin-managed)
# ─────────────────────────────────────────────────────────────────────────────

class CreditTopUpConfig(models.Model):
    """
    Singleton-ish configuration for credit top-up pricing.
    Admin can adjust the per-credit rate and min/max limits.
    Only one active config should exist at a time.
    """
    rate_per_credit_kobo = models.PositiveIntegerField(
        default=1400,
        validators=[MinValueValidator(1)],
        help_text='Price per credit in kobo (₦14 = 1400 kobo).'
    )
    rate_per_credit_usd_cents = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
        help_text='Price per credit in USD cents ($0.01 = 1 cent). Future use.'
    )
    currency = models.CharField(max_length=3, default='NGN')

    min_credits = models.PositiveIntegerField(
        default=10,
        validators=[MinValueValidator(1)],
        help_text='Minimum credits per top-up purchase.'
    )
    max_credits = models.PositiveIntegerField(
        default=100000,
        validators=[MinValueValidator(1)],
        help_text='Maximum credits per single top-up purchase.'
    )

    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='updated_topup_configs'
    )

    class Meta:
        verbose_name = 'Credit Top-Up Configuration'
        verbose_name_plural = 'Credit Top-Up Configurations'
        constraints = [
            models.UniqueConstraint(
                fields=['is_active'],
                condition=Q(is_active=True),
                name='uniq_active_topup_config',
            ),
            models.CheckConstraint(
                condition=Q(rate_per_credit_kobo__gt=0) & Q(min_credits__gte=1) & Q(max_credits__gte=models.F('min_credits')),
                name='chk_topup_config_valid_bounds',
            ),
        ]

    def __str__(self):
        rate_ngn = Decimal(self.rate_per_credit_kobo) / Decimal(100)
        return f"₦{rate_ngn:,.2f}/credit (min {self.min_credits}, max {self.max_credits})"

    @classmethod
    def get_active(cls):
        """Returns the active top-up configuration or None."""
        return cls.objects.filter(is_active=True).order_by('-updated_at', 'id').first()

    def calculate_amount_kobo(self, credits: int) -> int:
        """Server-side price calculation. Never trust client-submitted prices."""
        return credits * self.rate_per_credit_kobo


class CreditTopUpPack(models.Model):
    """
    Preset micro-pack for quick credit purchases (e.g., 10 credits — ₦140).
    Admin-configurable via the Admin Plans dashboard.
    """
    name = models.CharField(max_length=100)
    credits = models.PositiveIntegerField()
    custom_price_kobo = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text='Optional fixed price in kobo. When set, overrides config rate * credits.',
    )
    custom_price_usd_cents = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text='Optional fixed price in USD cents. When set, overrides config USD rate * credits.',
    )
    config = models.ForeignKey(
        CreditTopUpConfig,
        on_delete=models.CASCADE,
        related_name='packs'
    )
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['sort_order', 'credits']
        constraints = [
            models.UniqueConstraint(
                fields=['config', 'name'],
                name='uniq_pack_config_name',
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.credits} credits)"

    @property
    def price_kobo(self):
        """Returns explicit custom pack price if set, otherwise computed from config rate."""
        if self.custom_price_kobo is not None:
            return self.custom_price_kobo
        return self.config.calculate_amount_kobo(self.credits)

    @property
    def price_ngn(self):
        return Decimal(self.price_kobo) / Decimal(100)

    @property
    def price_usd_cents(self):
        """Returns explicit custom USD price in cents if set, otherwise computed from config USD rate."""
        if self.custom_price_usd_cents is not None:
            return self.custom_price_usd_cents
        return int(self.credits) * int(self.config.rate_per_credit_usd_cents)

    @property
    def price_usd(self):
        return Decimal(self.price_usd_cents) / Decimal(100)


# ─────────────────────────────────────────────────────────────────────────────
# USER SUBSCRIPTION / WALLET (One per User)
# ─────────────────────────────────────────────────────────────────────────────

class UserSubscription(models.Model):
    """
    The user's billing wallet — holds credit balance, active plan, and Paystack state.

    CRITICAL: Every read-modify-write on credit_balance MUST use
    select_for_update() inside transaction.atomic() via the wallet service.
    Direct .save() calls on credit_balance are forbidden.
    """

    class SubscriptionStatus(models.TextChoices):
        NONE = 'none', 'No Subscription'
        ACTIVE = 'active', 'Active'
        CANCELLED = 'cancelled', 'Cancelled'
        EXPIRED = 'expired', 'Expired'
        PAST_DUE = 'past_due', 'Past Due'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='subscription'
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='subscribers',
        help_text='Currently active subscription plan (null = no plan).'
    )

    credit_balance = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text='Total credit balance (subscription_credits + topup_credits). Must never go negative.'
    )
    subscription_credits = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text='Credits from subscription/trial/rollover (subject to cycle expiry/forfeiture).'
    )
    topup_credits = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text='Purchased top-up & admin-granted credits (non-expiring across billing cycles).'
    )
    free_trial_claimed = models.BooleanField(
        default=False,
        help_text='Whether this user has already claimed the 50-credit free trial.'
    )

    # Anti-abuse: canonical email hash to detect alias-based multi-trial fraud
    canonical_email_hash = models.CharField(
        max_length=64, blank=True, default='',
        help_text='SHA-256 hash of canonical (normalized) email for alias fraud detection.'
    )

    # Encrypted Paystack billing identifiers (AES-256/Fernet at rest)
    paystack_customer_code_encrypted = models.BinaryField(
        null=True, blank=True,
        help_text='Fernet-encrypted Paystack customer_code.'
    )
    paystack_authorization_code_encrypted = models.BinaryField(
        null=True, blank=True,
        help_text='Fernet-encrypted Paystack authorization_code.'
    )
    paystack_subscription_code = models.CharField(
        max_length=100, blank=True, default='',
        help_text='Paystack subscription code for managing recurring billing.'
    )

    subscription_status = models.CharField(
        max_length=15,
        choices=SubscriptionStatus.choices,
        default=SubscriptionStatus.NONE,
    )
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['subscription_status'], name='idx_usersub_status'),
            models.Index(fields=['canonical_email_hash'], name='idx_usersub_canon_hash'),
            models.Index(fields=['current_period_end'], name='idx_usersub_period_end'),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(credit_balance__gte=0) & Q(subscription_credits__gte=0) & Q(topup_credits__gte=0),
                name='chk_usersub_balance_non_negative',
            ),
            models.UniqueConstraint(
                fields=['canonical_email_hash'],
                condition=Q(free_trial_claimed=True) & ~Q(canonical_email_hash=''),
                name='uniq_free_trial_per_canonical_email',
            ),
        ]

    def __str__(self):
        plan_name = self.plan.name if self.plan else 'No Plan'
        return f"{self.user.email} — {plan_name} ({self.credit_balance} credits)"


# ─────────────────────────────────────────────────────────────────────────────
# CREDIT LEDGER (Immutable audit trail)
# ─────────────────────────────────────────────────────────────────────────────

class CreditLedger(models.Model):
    """
    Append-only immutable log of every credit change.
    Each entry records the delta and the balance_after for auditing.
    """

    class EntryType(models.TextChoices):
        FREE_TRIAL = 'free_trial', 'Free Trial Grant'
        SUBSCRIPTION_RENEWAL = 'subscription_renewal', 'Subscription Renewal'
        TOPUP = 'topup', 'Credit Top-Up'
        INFLUENCER_PULL = 'influencer_pull', 'Influencer Profile Pull'
        CAMPAIGN_POLL = 'campaign_poll', 'Campaign Post Polling'
        AI_INSIGHTS = 'ai_insights', 'AI Insights Generation'
        ADMIN_GRANT = 'admin_grant', 'Admin Manual Grant'
        ADMIN_DEDUCT = 'admin_deduct', 'Admin Manual Deduction'
        ROLLOVER = 'rollover', 'Credit Rollover'
        EXPIRY_FORFEIT = 'expiry_forfeit', 'Expiry/Cancellation Forfeit'
        REFUND = 'refund', 'Credit Refund'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='credit_ledger'
    )
    entry_type = models.CharField(max_length=25, choices=EntryType.choices)
    credits_change = models.IntegerField(
        help_text='Positive for additions, negative for deductions.'
    )
    balance_after = models.IntegerField(
        help_text='Credit balance immediately after this transaction.'
    )
    description = models.TextField(blank=True, default='')
    reference = models.CharField(
        max_length=200, blank=True, default='',
        help_text='Links to PaymentTransaction.reference or task ID.'
    )
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at'], name='idx_ledger_user_date'),
            models.Index(fields=['entry_type'], name='idx_ledger_entry_type'),
            models.Index(fields=['reference'], name='idx_ledger_reference'),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(balance_after__gte=0),
                name='chk_ledger_balance_non_negative',
            ),
        ]

    def __str__(self):
        sign = '+' if self.credits_change >= 0 else ''
        return f"{self.user.email} {sign}{self.credits_change} ({self.entry_type}) → {self.balance_after}"


# ─────────────────────────────────────────────────────────────────────────────
# PAYMENT TRANSACTIONS (Paystack payments — idempotent via unique reference)
# ─────────────────────────────────────────────────────────────────────────────

class PaymentTransaction(models.Model):
    """
    Records every Paystack payment attempt.
    The `reference` field has a UNIQUE constraint to guarantee idempotent crediting.
    """

    class TransactionType(models.TextChoices):
        SUBSCRIPTION = 'subscription', 'Subscription Payment'
        TOPUP = 'topup', 'Credit Top-Up'

    class TransactionStatus(models.TextChoices):
        INITIALIZED = 'initialized', 'Initialized'
        PENDING = 'pending', 'Pending'
        SUCCESS = 'success', 'Success'
        FAILED = 'failed', 'Failed'
        REVERSED = 'reversed', 'Reversed'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='payment_transactions'
    )
    reference = models.CharField(
        max_length=200, unique=True,
        help_text='Unique Paystack transaction reference — idempotency key.'
    )
    transaction_type = models.CharField(
        max_length=15, choices=TransactionType.choices
    )
    amount_kobo = models.BigIntegerField(
        help_text='Transaction amount in kobo (Paystack subunit).'
    )
    currency = models.CharField(max_length=3, default='NGN')
    credits_purchased = models.PositiveIntegerField(default=0)

    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='transactions'
    )

    status = models.CharField(
        max_length=15,
        choices=TransactionStatus.choices,
        default=TransactionStatus.INITIALIZED,
    )
    paystack_response = models.JSONField(null=True, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', '-created_at'], name='idx_payment_user_date'),
            models.Index(fields=['status'], name='idx_payment_status'),
        ]

    def __str__(self):
        return f"{self.reference} — {self.transaction_type} ₦{Decimal(self.amount_kobo) / Decimal(100):,.2f} [{self.status}]"


# ─────────────────────────────────────────────────────────────────────────────
# ANTI-ABUSE: Blocked Email Domains
# ─────────────────────────────────────────────────────────────────────────────

class BlockedEmailDomain(models.Model):
    """
    Admin-managed list of blocked email domains (disposable, temporary, etc.).
    Checked at registration and email change.
    """
    domain = models.CharField(max_length=255, unique=True, db_index=True)
    reason = models.TextField(blank=True, default='Disposable/temporary email provider.')
    added_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='blocked_domains_added'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['domain']

    def __str__(self):
        return self.domain


# ─────────────────────────────────────────────────────────────────────────────
# ANTI-ABUSE: IP Blacklist
# ─────────────────────────────────────────────────────────────────────────────

class IPBlacklist(models.Model):
    """
    IP addresses or CIDR ranges blocked from accessing the platform.
    Synced to Redis for O(1) middleware checking.
    """
    ip_address = models.GenericIPAddressField(
        db_index=True,
        help_text='Single IP address to block.'
    )
    cidr_range = models.CharField(
        max_length=43, blank=True, default='',
        help_text='Optional CIDR range (e.g., 192.168.1.0/24). If set, the whole range is blocked.'
    )
    reason = models.TextField(blank=True, default='')
    is_active = models.BooleanField(default=True)
    expires_at = models.DateTimeField(
        null=True, blank=True,
        help_text='If set, the ban expires at this time. Null = permanent.'
    )
    added_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='ip_bans_added'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'IP Blacklist Entry'
        verbose_name_plural = 'IP Blacklist Entries'
        indexes = [
            models.Index(fields=['is_active', 'ip_address'], name='idx_ipblacklist_active_ip'),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['ip_address', 'cidr_range'],
                name='uniq_ipblacklist_ip_cidr',
            ),
        ]

    def clean(self):
        super().clean()
        if self.cidr_range:
            try:
                ipaddress.ip_network(self.cidr_range, strict=False)
            except ValueError as exc:
                raise ValidationError({'cidr_range': f'Invalid CIDR range: {exc}'})

    def __str__(self):
        cidr = f" ({self.cidr_range})" if self.cidr_range else ""
        return f"{self.ip_address}{cidr} — {'Active' if self.is_active else 'Inactive'}"

    @property
    def is_expired(self):
        if self.expires_at is None:
            return False
        return timezone.now() > self.expires_at
