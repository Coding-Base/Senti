from django.contrib import admin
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


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'price_ngn', 'credits_per_cycle', 'is_active', 'is_archived', 'sort_order')
    list_filter = ('is_active', 'is_archived', 'is_free_trial')
    search_fields = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(CreditTopUpConfig)
class CreditTopUpConfigAdmin(admin.ModelAdmin):
    list_display = ('id', 'rate_per_credit_kobo', 'min_credits', 'max_credits', 'is_active')


@admin.register(CreditTopUpPack)
class CreditTopUpPackAdmin(admin.ModelAdmin):
    list_display = ('name', 'credits', 'is_active', 'sort_order')


@admin.register(UserSubscription)
class UserSubscriptionAdmin(admin.ModelAdmin):
    list_display = ('user', 'plan', 'credit_balance', 'subscription_status', 'free_trial_claimed')
    list_filter = ('subscription_status', 'free_trial_claimed')
    search_fields = ('user__email',)
    readonly_fields = ('credit_balance',)  # Enforce wallet service usage


@admin.register(CreditLedger)
class CreditLedgerAdmin(admin.ModelAdmin):
    list_display = ('user', 'entry_type', 'credits_change', 'balance_after', 'created_at')
    list_filter = ('entry_type',)
    search_fields = ('user__email', 'reference')
    readonly_fields = ('user', 'entry_type', 'credits_change', 'balance_after', 'description', 'reference', 'metadata', 'created_at')

    def has_add_permission(self, request):
        return False  # Ledger is append-only via wallet service

    def has_change_permission(self, request, obj=None):
        return False  # Immutable

    def has_delete_permission(self, request, obj=None):
        return False  # Immutable


@admin.register(PaymentTransaction)
class PaymentTransactionAdmin(admin.ModelAdmin):
    list_display = ('reference', 'user', 'transaction_type', 'amount_kobo', 'currency', 'status', 'created_at')
    list_filter = ('transaction_type', 'status', 'currency')
    search_fields = ('reference', 'user__email')
    readonly_fields = ('reference',)


@admin.register(BlockedEmailDomain)
class BlockedEmailDomainAdmin(admin.ModelAdmin):
    list_display = ('domain', 'reason', 'created_at')
    search_fields = ('domain',)


@admin.register(IPBlacklist)
class IPBlacklistAdmin(admin.ModelAdmin):
    list_display = ('ip_address', 'cidr_range', 'reason', 'is_active', 'expires_at', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('ip_address', 'reason')
