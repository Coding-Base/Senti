"""
Admin Billing & Anti-Abuse Serializers
======================================
Serializers for Admin Plan CRUD, Top-Up config & packs, User Wallet inspection,
BlockedEmailDomain, and IPBlacklist management.
"""

import ipaddress
import math
from decimal import Decimal
from rest_framework import serializers

from apps.billing.models import (
    SubscriptionPlan,
    CreditTopUpConfig,
    CreditTopUpPack,
    BlockedEmailDomain,
    IPBlacklist,
)
from apps.billing.serializers import (
    AdminSubscriptionPlanSerializer,
    CreditTopUpPackSerializer,
    CreditTopUpConfigSerializer,
    BlockedEmailDomainSerializer,
    IPBlacklistSerializer,
    AdminCreditGrantSerializer,
)


class AdminPlanWriteSerializer(serializers.ModelSerializer):
    """Validated serializer for creating/updating SubscriptionPlans in Admin."""
    class Meta:
        model = SubscriptionPlan
        fields = (
            'id', 'name', 'slug', 'description',
            'price_ngn', 'price_usd', 'currency',
            'credits_per_cycle', 'cycle_days',
            'is_free_trial', 'is_active', 'is_archived',
            'sort_order',
        )

    def validate_currency(self, value):
        val = (value or 'NGN').strip().upper()
        if val != 'NGN':
            raise serializers.ValidationError(
                "Only NGN is currently active for Paystack checkout. Use price_usd to configure future USD pricing."
            )
        return val

    def validate(self, attrs):
        is_free_trial = attrs.get('is_free_trial', getattr(self.instance, 'is_free_trial', False))
        price_ngn = attrs.get('price_ngn', getattr(self.instance, 'price_ngn', Decimal('0')))
        price_usd = attrs.get('price_usd', getattr(self.instance, 'price_usd', Decimal('0')))
        cycle_days = attrs.get('cycle_days', getattr(self.instance, 'cycle_days', 30))
        is_archived = attrs.get('is_archived', getattr(self.instance, 'is_archived', False))
        is_active = attrs.get('is_active', getattr(self.instance, 'is_active', True))

        if self.instance is not None and 'is_free_trial' in attrs:
            if attrs['is_free_trial'] != self.instance.is_free_trial:
                raise serializers.ValidationError({
                    'is_free_trial': 'The free-trial designation cannot be changed after creation.'
                })

        if is_free_trial:
            qs = SubscriptionPlan.objects.filter(is_free_trial=True)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({
                    'is_free_trial': 'Only one Free Trial plan can exist.'
                })
            if Decimal(str(price_ngn)) != Decimal('0') or Decimal(str(price_usd)) != Decimal('0'):
                raise serializers.ValidationError({
                    'price_ngn': 'Free trial plans must have 0 price in NGN and USD.'
                })
            if is_archived:
                raise serializers.ValidationError({
                    'is_archived': 'The Free Trial plan cannot be archived.'
                })
        else:
            if Decimal(str(price_ngn)) < Decimal('100'):
                raise serializers.ValidationError({
                    'price_ngn': 'Paid plans must be at least ₦100 (Paystack checkout minimum).'
                })

        min_cycle = 0 if is_free_trial else 1
        if cycle_days < min_cycle:
            raise serializers.ValidationError({
                'cycle_days': f'Billing cycle must be at least {min_cycle} day(s).'
            })

        if is_archived and is_active:
            if 'is_archived' in attrs and 'is_active' not in attrs:
                attrs['is_active'] = False
            else:
                raise serializers.ValidationError({
                    'is_active': 'An archived plan cannot remain active.'
                })
        return attrs


class AdminTopUpConfigUpdateSerializer(serializers.ModelSerializer):
    """Validates updates to the active CreditTopUpConfig."""
    class Meta:
        model = CreditTopUpConfig
        fields = (
            'id', 'rate_per_credit_kobo', 'rate_per_credit_usd_cents',
            'currency', 'min_credits', 'max_credits',
        )

    def validate_currency(self, value):
        val = (value or 'NGN').strip().upper()
        if val != 'NGN':
            raise serializers.ValidationError(
                "Only NGN is currently active for Paystack checkout. Use rate_per_credit_usd_cents for future USD pricing."
            )
        return val

    def validate(self, attrs):
        rate = attrs.get('rate_per_credit_kobo', getattr(self.instance, 'rate_per_credit_kobo', 1400))
        min_c = attrs.get('min_credits', getattr(self.instance, 'min_credits', 10))
        max_c = attrs.get('max_credits', getattr(self.instance, 'max_credits', 100000))

        if rate < 1:
            raise serializers.ValidationError({'rate_per_credit_kobo': 'Rate must be >= 1 kobo.'})
        if min_c < 1:
            raise serializers.ValidationError({'min_credits': 'Minimum credits must be >= 1.'})
        if max_c < min_c:
            raise serializers.ValidationError({'max_credits': 'Max credits must be >= min credits.'})

        min_required_for_floor = math.ceil(10000 / rate)
        if min_c * rate < 10000:
            raise serializers.ValidationError({
                'min_credits': (
                    f"Minimum purchase must satisfy Paystack's ₦100 (10,000 kobo) floor. "
                    f"At {rate} kobo/credit, set min_credits >= {min_required_for_floor}."
                )
            })
        return attrs


class AdminTopUpPackWriteSerializer(serializers.ModelSerializer):
    """Validates creating/updating preset CreditTopUpPack rows with optional explicit NGN and USD amounts."""
    price_kobo = serializers.IntegerField(read_only=True)
    price_ngn = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    price_usd_cents = serializers.IntegerField(read_only=True)
    price_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    amount_ngn = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        allow_null=True,
        write_only=True,
    )
    amount_usd = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        allow_null=True,
        write_only=True,
    )

    class Meta:
        model = CreditTopUpPack
        fields = (
            'id',
            'name',
            'credits',
            'custom_price_kobo',
            'custom_price_usd_cents',
            'amount_ngn',
            'amount_usd',
            'sort_order',
            'is_active',
            'price_kobo',
            'price_ngn',
            'price_usd_cents',
            'price_usd',
        )

    def validate(self, attrs):
        credits = attrs.get('credits', getattr(self.instance, 'credits', None))
        is_active = attrs.get('is_active', getattr(self.instance, 'is_active', True))

        if 'amount_ngn' in attrs:
            amount_ngn = attrs.pop('amount_ngn')
            if amount_ngn is None:
                attrs['custom_price_kobo'] = None
            else:
                kobo = int((amount_ngn * 100).to_integral_value())
                if kobo < 10000:
                    raise serializers.ValidationError({
                        'amount_ngn': 'NGN amount must be at least ₦100.00 (Paystack minimum floor).'
                    })
                attrs['custom_price_kobo'] = kobo

        if 'amount_usd' in attrs:
            amount_usd = attrs.pop('amount_usd')
            if amount_usd is None:
                attrs['custom_price_usd_cents'] = None
            else:
                cents = int((amount_usd * 100).to_integral_value())
                if cents < 1:
                    raise serializers.ValidationError({
                        'amount_usd': 'USD amount must be greater than $0.00.'
                    })
                attrs['custom_price_usd_cents'] = cents

        custom_price_kobo = attrs.get(
            'custom_price_kobo', getattr(self.instance, 'custom_price_kobo', None)
        )

        if credits is None or credits < 1:
            raise serializers.ValidationError({'credits': 'Credits must be positive.'})

        if is_active:
            config = CreditTopUpConfig.get_active()
            if not config:
                raise serializers.ValidationError("No active top-up configuration found.")
            if custom_price_kobo is not None:
                if custom_price_kobo < 10000:
                    raise serializers.ValidationError({
                        'amount_ngn': 'Active pack price must meet the ₦100 Paystack minimum floor.'
                    })
            else:
                if credits < config.min_credits:
                    raise serializers.ValidationError({
                        'credits': f"Active pack credits must be at least {config.min_credits}."
                    })
                if credits > config.max_credits:
                    raise serializers.ValidationError({
                        'credits': f"Active pack credits cannot exceed {config.max_credits}."
                    })
                if config.calculate_amount_kobo(credits) < 10000:
                    raise serializers.ValidationError({
                        'credits': "Active pack price must meet the ₦100 Paystack minimum floor."
                    })
        return attrs


class AdminCreditSetSerializer(serializers.Serializer):
    """Validates exact balance override (can set to 0)."""
    credits = serializers.IntegerField(min_value=0, max_value=10_000_000)
    reason = serializers.CharField(max_length=500)


class AdminBlockedDomainWriteSerializer(BlockedEmailDomainSerializer):
    def to_internal_value(self, data):
        ret = super().to_internal_value(data)
        if 'domain' in ret and isinstance(ret['domain'], str):
            ret['domain'] = ret['domain'].strip().lower().rstrip('.')
        return ret

    def validate_domain(self, value):
        raw = (value or '').strip().lower().rstrip('.')
        try:
            ascii_dom = raw.encode('idna').decode('ascii').lower()
        except UnicodeError:
            raise serializers.ValidationError("Invalid domain encoding.")
        labels = [lbl for lbl in ascii_dom.split('.') if lbl]
        if len(labels) < 2 or '..' in ascii_dom or ' ' in ascii_dom or '@' in ascii_dom:
            raise serializers.ValidationError("Enter a valid domain name (e.g., tempmail.xyz).")
        return ascii_dom


class AdminIPBlacklistWriteSerializer(IPBlacklistSerializer):
    def validate_ip_address(self, value):
        try:
            ip_obj = ipaddress.ip_address(str(value).strip())
            if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
                return str(ip_obj.ipv4_mapped)
            return str(ip_obj)
        except ValueError as exc:
            raise serializers.ValidationError(f"Invalid IP address: {exc}")

    def validate(self, attrs):
        # Preserve existing cidr_range on partial PATCH requests that omit it
        if 'cidr_range' in attrs:
            cidr = (attrs.get('cidr_range') or '').strip()
            if cidr:
                try:
                    net = ipaddress.ip_network(cidr, strict=False)
                    attrs['cidr_range'] = str(net)
                except ValueError as exc:
                    raise serializers.ValidationError({'cidr_range': f"Invalid CIDR range: {exc}"})
            else:
                attrs['cidr_range'] = ''
        return attrs


__all__ = [
    'AdminSubscriptionPlanSerializer',
    'AdminPlanWriteSerializer',
    'CreditTopUpPackSerializer',
    'CreditTopUpConfigSerializer',
    'AdminTopUpConfigUpdateSerializer',
    'AdminTopUpPackWriteSerializer',
    'AdminCreditGrantSerializer',
    'AdminCreditSetSerializer',
    'AdminBlockedDomainWriteSerializer',
    'AdminIPBlacklistWriteSerializer',
]
