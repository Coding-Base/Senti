"""
Billing Serializers
===================
DRF serializers for subscription plans, wallet, credit ledger, top-ups, and anti-abuse models.
"""

from decimal import Decimal
import math
from urllib.parse import urlparse
from django.conf import settings
from rest_framework import serializers
from apps.billing.models import (
    SubscriptionPlan,
    CreditTopUpConfig,
    CreditTopUpPack,
    UserSubscription,
    CreditLedger,
    PaymentTransaction,
    BlockedEmailDomain,
    IPBlacklist,
)


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    """Public-facing plan serializer (used on pricing pages)."""
    price_kobo = serializers.IntegerField(read_only=True)

    class Meta:
        model = SubscriptionPlan
        fields = (
            'id', 'name', 'slug', 'description',
            'price_ngn', 'price_usd', 'currency',
            'credits_per_cycle', 'cycle_days',
            'is_free_trial', 'is_active',
            'sort_order', 'price_kobo',
        )
        read_only_fields = ('id', 'price_kobo')


class AdminSubscriptionPlanSerializer(serializers.ModelSerializer):
    """Full plan serializer for admin CRUD, including archived state."""
    price_kobo = serializers.IntegerField(read_only=True)
    subscriber_count = serializers.SerializerMethodField()

    class Meta:
        model = SubscriptionPlan
        fields = (
            'id', 'name', 'slug', 'description',
            'price_ngn', 'price_usd', 'currency',
            'credits_per_cycle', 'cycle_days',
            'is_free_trial', 'is_active', 'is_archived',
            'paystack_plan_code', 'sort_order',
            'price_kobo', 'subscriber_count',
            'created_at', 'updated_at',
        )

    def get_subscriber_count(self, obj):
        return obj.subscribers.filter(
            subscription_status__in=['active', 'past_due']
        ).count()


class CreditTopUpPackSerializer(serializers.ModelSerializer):
    """Preset micro-pack with computed or custom prices in NGN and USD."""
    price_kobo = serializers.IntegerField(read_only=True)
    price_ngn = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    price_usd_cents = serializers.IntegerField(read_only=True)
    price_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = CreditTopUpPack
        fields = (
            'id',
            'name',
            'credits',
            'custom_price_kobo',
            'custom_price_usd_cents',
            'price_kobo',
            'price_ngn',
            'price_usd_cents',
            'price_usd',
            'sort_order',
            'is_active',
        )


class CreditTopUpConfigSerializer(serializers.ModelSerializer):
    """Top-up configuration with nested active packs."""
    packs = serializers.SerializerMethodField()

    class Meta:
        model = CreditTopUpConfig
        fields = (
            'id', 'rate_per_credit_kobo', 'rate_per_credit_usd_cents',
            'currency', 'min_credits', 'max_credits', 'is_active',
            'packs', 'updated_at',
        )

    def get_packs(self, instance):
        active_packs = [p for p in instance.packs.all() if p.is_active]
        return CreditTopUpPackSerializer(active_packs, many=True).data


class UserWalletSerializer(serializers.ModelSerializer):
    """User-facing wallet info: balance, plan, subscription status."""
    plan = SubscriptionPlanSerializer(read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = UserSubscription
        fields = (
            'id', 'email', 'plan',
            'credit_balance', 'subscription_credits', 'topup_credits',
            'free_trial_claimed',
            'subscription_status',
            'current_period_start', 'current_period_end',
            'cancelled_at',
            'created_at', 'updated_at',
        )
        read_only_fields = fields


class CreditLedgerSerializer(serializers.ModelSerializer):
    """Read-only serializer for credit ledger entries."""
    entry_type_display = serializers.CharField(
        source='get_entry_type_display', read_only=True
    )

    class Meta:
        model = CreditLedger
        fields = (
            'id', 'entry_type', 'entry_type_display',
            'credits_change', 'balance_after',
            'description', 'reference', 'metadata',
            'created_at',
        )
        read_only_fields = fields


class PaymentTransactionSerializer(serializers.ModelSerializer):
    """Read-only transaction log serializer."""
    transaction_type_display = serializers.CharField(
        source='get_transaction_type_display', read_only=True
    )
    status_display = serializers.CharField(
        source='get_status_display', read_only=True
    )
    amount_ngn = serializers.SerializerMethodField()

    class Meta:
        model = PaymentTransaction
        fields = (
            'id', 'reference', 'transaction_type', 'transaction_type_display',
            'amount_kobo', 'amount_ngn', 'currency',
            'credits_purchased', 'status', 'status_display',
            'verified_at', 'created_at',
        )
        read_only_fields = fields

    def get_amount_ngn(self, obj):
        return f"{(Decimal(obj.amount_kobo) / Decimal(100)):.2f}"


def _validate_callback_origin(url: str) -> str:
    """Restrict callback_url to the exact configured FRONTEND_URL origin to prevent open redirects or scheme downgrades."""
    if not url:
        return url
    allowed = urlparse(getattr(settings, 'FRONTEND_URL', 'http://localhost:3000'))
    parsed = urlparse(url)
    if (
        parsed.scheme.lower() != allowed.scheme.lower()
        or parsed.username
        or parsed.password
        or (parsed.hostname or '').lower() != (allowed.hostname or '').lower()
        or parsed.port != allowed.port
    ):
        raise serializers.ValidationError("callback_url must match the application frontend origin.")
    return url


class TopUpInitializeSerializer(serializers.Serializer):
    """Validates top-up requests. Server recalculates price — never trusts client."""
    credits = serializers.IntegerField(min_value=1, required=False)
    pack_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    callback_url = serializers.URLField(required=False, allow_blank=True)

    def validate_callback_url(self, value):
        return _validate_callback_origin(value)

    def validate(self, attrs):
        config = CreditTopUpConfig.get_active()
        if not config or config.rate_per_credit_kobo <= 0:
            raise serializers.ValidationError("Credit top-ups are currently unavailable.")

        pack_id = attrs.get('pack_id')
        if pack_id is not None:
            pack = CreditTopUpPack.objects.filter(
                pk=pack_id, config=config, is_active=True
            ).first()
            if not pack:
                raise serializers.ValidationError({'pack_id': 'Selected top-up pack is not available.'})
            if pack.price_kobo < 10000:
                raise serializers.ValidationError({'pack_id': 'Top-up pack price must be at least ₦100.'})
            self._config = config
            self._pack = pack
            attrs['credits'] = pack.credits
            return attrs

        value = attrs.get('credits')
        if value is None:
            raise serializers.ValidationError({'credits': 'Credits quantity is required.'})
        if value < config.min_credits:
            raise serializers.ValidationError({'credits': f"Minimum top-up is {config.min_credits} credits."})
        if value > config.max_credits:
            raise serializers.ValidationError({'credits': f"Maximum top-up is {config.max_credits} credits per purchase."})
        amount_kobo = config.calculate_amount_kobo(value)
        if amount_kobo < 10000:
            min_credits_for_floor = max(1, math.ceil(10000 / config.rate_per_credit_kobo))
            raise serializers.ValidationError({
                'credits': f"Top-up amount must be at least ₦100. Buy at least {min_credits_for_floor} credits."
            })
        self._config = config
        self._pack = None
        return attrs


class SubscribeInitializeSerializer(serializers.Serializer):
    """Validates subscription purchase requests."""
    plan_id = serializers.IntegerField()
    callback_url = serializers.URLField(required=False, allow_blank=True)

    def validate_callback_url(self, value):
        return _validate_callback_origin(value)

    def validate_plan_id(self, value):
        try:
            plan = SubscriptionPlan.objects.get(
                id=value, is_active=True, is_archived=False, is_free_trial=False
            )
        except SubscriptionPlan.DoesNotExist:
            raise serializers.ValidationError("Invalid or inactive subscription plan.")
        if plan.price_kobo < 10000:
            raise serializers.ValidationError("Subscription plan price is below minimum checkout floor (₦100).")
        self._plan = plan
        return value


class BlockedEmailDomainSerializer(serializers.ModelSerializer):
    added_by_email = serializers.EmailField(source='added_by.email', read_only=True, default=None)

    class Meta:
        model = BlockedEmailDomain
        fields = ('id', 'domain', 'reason', 'added_by_email', 'created_at')
        read_only_fields = ('id', 'added_by_email', 'created_at')

    def validate_domain(self, value):
        return value.strip().lower()


class IPBlacklistSerializer(serializers.ModelSerializer):
    added_by_email = serializers.EmailField(source='added_by.email', read_only=True, default=None)
    is_expired = serializers.BooleanField(read_only=True)

    class Meta:
        model = IPBlacklist
        fields = (
            'id', 'ip_address', 'cidr_range', 'reason',
            'is_active', 'expires_at', 'is_expired',
            'added_by_email', 'created_at',
        )
        read_only_fields = ('id', 'is_expired', 'added_by_email', 'created_at')


class AdminCreditGrantSerializer(serializers.Serializer):
    """Validates admin manual credit grant/deduct."""
    credits = serializers.IntegerField(min_value=1, max_value=10_000_000)
    reason = serializers.CharField(max_length=500)
