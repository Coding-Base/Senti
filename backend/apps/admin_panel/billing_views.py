"""
Admin Billing & Anti-Abuse Views
================================
RBAC-enforced endpoints under /api/v1/admin/billing/ for:
  - Subscription Plans CRUD + Paystack sync
  - Credit Top-Up rate configuration & preset micro-packs CRUD
  - Revenue & transaction monitoring
  - BlockedEmailDomain management
  - IPBlacklist management (synced to Redis via signals, with self-ban & broad-CIDR guards)
"""

import ipaddress
import logging
from decimal import Decimal
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.admin_panel.models import AdminAuditLog
from apps.admin_panel.pagination import StandardAdminPagination
from apps.admin_panel.permissions import IsPlatformAdmin, RequireSuperAdmin
from apps.admin_panel.billing_serializers import (
    AdminSubscriptionPlanSerializer,
    AdminPlanWriteSerializer,
    AdminTopUpConfigUpdateSerializer,
    AdminTopUpPackWriteSerializer,
    AdminBlockedDomainWriteSerializer,
    AdminIPBlacklistWriteSerializer,
)
from apps.billing.models import (
    SubscriptionPlan,
    CreditTopUpConfig,
    CreditTopUpPack,
    UserSubscription,
    PaymentTransaction,
    BlockedEmailDomain,
    IPBlacklist,
)
from apps.billing.serializers import (
    CreditTopUpConfigSerializer,
    CreditTopUpPackSerializer,
    PaymentTransactionSerializer,
    BlockedEmailDomainSerializer,
    IPBlacklistSerializer,
)
from apps.billing.services.anti_abuse import get_client_ip
from apps.billing.services.paystack import PaystackClient, PaystackError
from apps.billing.signals import _sync_entry_to_redis

logger = logging.getLogger(__name__)


def _validate_ip_ban_target(request, target_ip: str, target_cidr: str) -> None:
    """
    Prevent self-lockout and catastrophic broad network bans (e.g., 0.0.0.0/0, ::/0).
    Called on both create and update/partial_update.
    """
    caller_ip = get_client_ip(request)
    if target_cidr:
        try:
            net = ipaddress.ip_network(target_cidr, strict=False)
        except ValueError as exc:
            raise ValidationError({'cidr_range': f'Invalid CIDR range: {exc}'})
        if (net.version == 4 and net.prefixlen < 8) or (net.version == 6 and net.prefixlen < 32):
            raise ValidationError({
                'cidr_range': 'CIDR prefix is too broad (min /8 for IPv4, /32 for IPv6).'
            })
        if caller_ip:
            try:
                if ipaddress.ip_address(caller_ip) in net:
                    raise ValidationError({
                        'cidr_range': 'You cannot blacklist a CIDR range that includes your own IP.'
                    })
            except ValueError:
                pass
    if caller_ip and target_ip == caller_ip:
        raise ValidationError({'ip_address': 'You cannot blacklist your own current IP address.'})


class AdminSubscriptionPlanViewSet(viewsets.ModelViewSet):
    """
    Admin CRUD for subscription plans + Paystack plan sync.
    Read: any active Platform Admin. Write/Sync: Super Admin only.
    """
    queryset = SubscriptionPlan.objects.all().order_by('sort_order', 'price_ngn')

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsPlatformAdmin()]
        return [IsPlatformAdmin(), RequireSuperAdmin()]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AdminPlanWriteSerializer
        return AdminSubscriptionPlanSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            plan = serializer.save()
        except IntegrityError:
            return Response(
                {'slug': ['A subscription plan with this slug already exists.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.CREATE,
            entity_type='SubscriptionPlan',
            entity_id=plan.id,
            description=f"Created subscription plan '{plan.name}' ({plan.credits_per_cycle} credits)",
            request=request,
        )
        return Response(AdminSubscriptionPlanSerializer(plan).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        old_price = instance.price_ngn
        old_cycle = instance.cycle_days
        old_currency = instance.currency

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            plan = serializer.save()
        except IntegrityError:
            return Response(
                {'slug': ['A subscription plan with this slug already exists.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            plan.paystack_plan_code
            and (plan.price_ngn != old_price or plan.cycle_days != old_cycle or plan.currency != old_currency)
        ):
            plan.paystack_plan_code = ''
            plan.save(update_fields=['paystack_plan_code', 'updated_at'])

        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.UPDATE,
            entity_type='SubscriptionPlan',
            entity_id=plan.id,
            description=f"Updated subscription plan '{plan.name}' (₦{plan.price_ngn}, {plan.credits_per_cycle} credits)",
            request=request,
        )
        return Response(AdminSubscriptionPlanSerializer(plan).data)

    def destroy(self, request, *args, **kwargs):
        with transaction.atomic():
            plan = SubscriptionPlan.objects.select_for_update().get(pk=self.get_object().pk)
            if plan.is_free_trial:
                return Response(
                    {'detail': 'The Free Trial plan cannot be deleted; toggle is_active instead.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            has_links = plan.subscribers.exists() or plan.transactions.exists()
            if has_links:
                plan.is_active = False
                plan.is_archived = True
                plan.save(update_fields=['is_active', 'is_archived', 'updated_at'])
                AdminAuditLog.log_action(
                    admin_user=request.user,
                    action=AdminAuditLog.Actions.UPDATE,
                    entity_type='SubscriptionPlan',
                    entity_id=plan.id,
                    description=f"Archived subscription plan '{plan.name}' (referenced by subscribers/transactions)",
                    request=request,
                )
                return Response(AdminSubscriptionPlanSerializer(plan).data, status=status.HTTP_200_OK)

            plan_id, plan_name = plan.id, plan.name
            plan.delete()
            AdminAuditLog.log_action(
                admin_user=request.user,
                action=AdminAuditLog.Actions.DELETE,
                entity_type='SubscriptionPlan',
                entity_id=plan_id,
                description=f"Deleted unused subscription plan '{plan_name}'",
                request=request,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], url_path='sync-paystack')
    def sync_paystack(self, request, pk=None):
        """Create/sync a Paystack recurring plan and persist paystack_plan_code."""
        plan = self.get_object()
        if plan.is_free_trial or plan.price_kobo < 10000:
            return Response(
                {'detail': 'Only paid plans (>= ₦100) can be synced to Paystack.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if plan.is_archived or not plan.is_active:
            return Response(
                {'detail': 'Archived or inactive plans cannot be synced to Paystack.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        force = bool(request.data.get('force'))
        if plan.paystack_plan_code and not force:
            return Response(
                {
                    'detail': (
                        f"Plan is already synced ({plan.paystack_plan_code}). "
                        "Pass {\"force\": true} to create a new Paystack plan."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        interval = 'annually' if plan.cycle_days >= 360 else 'monthly'
        try:
            data = PaystackClient().create_plan(
                name=plan.name,
                amount_kobo=plan.price_kobo,
                interval=interval,
                currency=plan.currency,
            )
        except PaystackError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        plan_code = data.get('plan_code', '')
        if not plan_code:
            return Response(
                {'detail': 'Paystack did not return a plan_code.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        plan.paystack_plan_code = plan_code
        plan.save(update_fields=['paystack_plan_code', 'updated_at'])

        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.CONFIG_CHANGE,
            entity_type='SubscriptionPlan',
            entity_id=plan.id,
            description=f"Synced plan '{plan.name}' to Paystack ({plan_code})",
            metadata={'paystack_plan_code': plan_code, 'interval': interval},
            request=request,
        )
        return Response(AdminSubscriptionPlanSerializer(plan).data)


class AdminTopUpConfigView(APIView):
    """
    GET /admin/billing/topup-config/ — read active top-up config & preset packs (Platform Admin)
    PATCH/PUT /admin/billing/topup-config/ — update rate & min/max limits (Super Admin)
    """

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsPlatformAdmin()]
        return [IsPlatformAdmin(), RequireSuperAdmin()]

    def get(self, request):
        config = (
            CreditTopUpConfig.objects.filter(is_active=True)
            .prefetch_related('packs')
            .order_by('-updated_at', 'id')
            .first()
        )
        if not config:
            return Response({
                'id': None,
                'rate_per_credit_kobo': 1400,
                'rate_per_credit_usd_cents': 1,
                'currency': 'NGN',
                'min_credits': 10,
                'max_credits': 100000,
                'is_active': False,
                'packs': [],
                'all_packs': [],
                'updated_at': None,
            })
        data = CreditTopUpConfigSerializer(config).data
        data['all_packs'] = CreditTopUpPackSerializer(
            config.packs.all().order_by('sort_order', 'credits'), many=True
        ).data
        return Response(data)

    def patch(self, request):
        return self._update_config(request)

    def put(self, request):
        return self._update_config(request)

    def _update_config(self, request):
        with transaction.atomic():
            config = CreditTopUpConfig.objects.select_for_update().filter(is_active=True).order_by('-updated_at', 'id').first()
            if not config:
                try:
                    config = CreditTopUpConfig.objects.create(is_active=True, updated_by=request.user)
                except IntegrityError:
                    config = CreditTopUpConfig.get_active()

            serializer = AdminTopUpConfigUpdateSerializer(config, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            updated = serializer.save(updated_by=request.user)

            # Deactivate any preset packs invalidated by the new rate or credit bounds
            deactivated_packs = []
            for pack in updated.packs.filter(is_active=True):
                if (
                    pack.credits < updated.min_credits
                    or pack.credits > updated.max_credits
                    or updated.calculate_amount_kobo(pack.credits) < 10000
                ):
                    pack.is_active = False
                    pack.save(update_fields=['is_active'])
                    deactivated_packs.append(pack.name)

            AdminAuditLog.log_action(
                admin_user=request.user,
                action=AdminAuditLog.Actions.CONFIG_CHANGE,
                entity_type='CreditTopUpConfig',
                entity_id=updated.id,
                description=(
                    f"Updated top-up rate to {updated.rate_per_credit_kobo} kobo/credit "
                    f"(min={updated.min_credits}, max={updated.max_credits})"
                ),
                metadata={'deactivated_packs': deactivated_packs},
                request=request,
            )

        data = CreditTopUpConfigSerializer(updated).data
        data['all_packs'] = CreditTopUpPackSerializer(
            updated.packs.all().order_by('sort_order', 'credits'), many=True
        ).data
        data['deactivated_packs'] = deactivated_packs
        return Response(data)


class AdminTopUpPackViewSet(viewsets.ModelViewSet):
    """CRUD for Admin-configurable preset top-up micro-packs."""

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsPlatformAdmin()]
        return [IsPlatformAdmin(), RequireSuperAdmin()]

    def get_queryset(self):
        return CreditTopUpPack.objects.select_related('config').order_by('sort_order', 'credits')

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AdminTopUpPackWriteSerializer
        return CreditTopUpPackSerializer

    def create(self, request, *args, **kwargs):
        config = CreditTopUpConfig.get_active()
        if not config:
            try:
                config = CreditTopUpConfig.objects.create(is_active=True, updated_by=request.user)
            except IntegrityError:
                config = CreditTopUpConfig.get_active()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            pack = serializer.save(config=config)
        except IntegrityError:
            return Response(
                {'name': ['A top-up pack with this name already exists.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.CREATE,
            entity_type='CreditTopUpPack',
            entity_id=pack.id,
            description=f"Created top-up pack '{pack.name}' ({pack.credits} credits)",
            request=request,
        )
        return Response(CreditTopUpPackSerializer(pack).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            pack = serializer.save()
        except IntegrityError:
            return Response(
                {'name': ['A top-up pack with this name already exists.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.UPDATE,
            entity_type='CreditTopUpPack',
            entity_id=pack.id,
            description=f"Updated top-up pack '{pack.name}' ({pack.credits} credits, active={pack.is_active})",
            request=request,
        )
        return Response(CreditTopUpPackSerializer(pack).data)

    def perform_destroy(self, instance):
        pack_id, pack_name = instance.id, instance.name
        instance.delete()
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.DELETE,
            entity_type='CreditTopUpPack',
            entity_id=pack_id,
            description=f"Deleted top-up pack '{pack_name}'",
            request=self.request,
        )


class AdminBillingOverviewView(APIView):
    """Summary KPIs for billing, revenue, subscribers, and anti-abuse posture."""
    permission_classes = (IsPlatformAdmin,)

    def get(self, request):
        now = timezone.now()
        success_txns = PaymentTransaction.objects.filter(
            status=PaymentTransaction.TransactionStatus.SUCCESS,
            currency='NGN',
        )
        total_kobo = success_txns.aggregate(total=Sum('amount_kobo'))['total'] or 0
        topup_kobo = (
            success_txns.filter(transaction_type=PaymentTransaction.TransactionType.TOPUP)
            .aggregate(total=Sum('amount_kobo'))['total']
            or 0
        )
        sub_kobo = (
            success_txns.filter(transaction_type=PaymentTransaction.TransactionType.SUBSCRIPTION)
            .aggregate(total=Sum('amount_kobo'))['total']
            or 0
        )
        active_subscribers = (
            UserSubscription.objects.filter(
                subscription_status=UserSubscription.SubscriptionStatus.ACTIVE,
                plan__is_free_trial=False,
            )
            .filter(Q(current_period_end__isnull=True) | Q(current_period_end__gte=now))
            .count()
        )
        total_credits_in_circulation = (
            UserSubscription.objects.aggregate(total=Sum('credit_balance'))['total'] or 0
        )
        active_ip_bans = (
            IPBlacklist.objects.filter(is_active=True)
            .exclude(expires_at__lte=now)
            .count()
        )

        return Response({
            'total_revenue_kobo': total_kobo,
            'total_revenue_ngn': f"{(Decimal(total_kobo) / Decimal(100)):.2f}",
            'subscription_revenue_ngn': f"{(Decimal(sub_kobo) / Decimal(100)):.2f}",
            'topup_revenue_ngn': f"{(Decimal(topup_kobo) / Decimal(100)):.2f}",
            'successful_transactions': success_txns.count(),
            'active_paid_subscribers': active_subscribers,
            'total_credits_in_circulation': total_credits_in_circulation,
            'blocked_domains_count': BlockedEmailDomain.objects.count(),
            'active_ip_bans_count': active_ip_bans,
        })


class AdminBillingTransactionsView(APIView):
    """Paginated list of Paystack transactions for admin auditing."""
    permission_classes = (IsPlatformAdmin,)

    def get(self, request):
        qs = PaymentTransaction.objects.select_related('user', 'plan').order_by('-created_at')
        tx_status = request.query_params.get('status')
        tx_type = request.query_params.get('transaction_type')
        search = (request.query_params.get('search') or '').strip()

        if tx_status:
            qs = qs.filter(status=tx_status)
        if tx_type:
            qs = qs.filter(transaction_type=tx_type)
        if search:
            qs = qs.filter(Q(reference__icontains=search) | Q(user__email__icontains=search))

        paginator = StandardAdminPagination()
        page = paginator.paginate_queryset(qs, request)
        serialized = PaymentTransactionSerializer(page, many=True).data
        for txn, row in zip(page, serialized):
            row['user_email'] = txn.user.email
            row['plan_name'] = txn.plan.name if txn.plan else None
        return paginator.get_paginated_response(serialized)


class AdminBlockedDomainViewSet(viewsets.ModelViewSet):
    """Admin CRUD for BlockedEmailDomain table."""
    pagination_class = StandardAdminPagination

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsPlatformAdmin()]
        return [IsPlatformAdmin(), RequireSuperAdmin()]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AdminBlockedDomainWriteSerializer
        return BlockedEmailDomainSerializer

    def get_queryset(self):
        qs = BlockedEmailDomain.objects.select_related('added_by').order_by('domain')
        search = (self.request.query_params.get('search') or '').strip()
        if search:
            qs = qs.filter(Q(domain__icontains=search) | Q(reason__icontains=search))
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            entry = serializer.save(added_by=request.user)
        except IntegrityError:
            return Response(
                {'domain': ['This domain is already blocked.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.CREATE,
            entity_type='BlockedEmailDomain',
            entity_id=entry.id,
            description=f"Blocked email domain '{entry.domain}'",
            request=request,
        )
        return Response(BlockedEmailDomainSerializer(entry).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        try:
            entry = serializer.save()
        except IntegrityError:
            return Response(
                {'domain': ['This domain is already blocked.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.UPDATE,
            entity_type='BlockedEmailDomain',
            entity_id=entry.id,
            description=f"Updated blocked domain '{entry.domain}'",
            request=request,
        )
        return Response(BlockedEmailDomainSerializer(entry).data)

    def perform_destroy(self, instance):
        entry_id, domain = instance.id, instance.domain
        instance.delete()
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.DELETE,
            entity_type='BlockedEmailDomain',
            entity_id=entry_id,
            description=f"Removed email domain block '{domain}'",
            request=self.request,
        )


class AdminIPBlacklistViewSet(viewsets.ModelViewSet):
    """Admin CRUD for IPBlacklist with Redis synchronization and self-lockout/broad-CIDR guards."""
    pagination_class = StandardAdminPagination

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsPlatformAdmin()]
        return [IsPlatformAdmin(), RequireSuperAdmin()]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return AdminIPBlacklistWriteSerializer
        return IPBlacklistSerializer

    def get_queryset(self):
        qs = IPBlacklist.objects.select_related('added_by').order_by('-created_at')
        search = (self.request.query_params.get('search') or '').strip()
        is_active = self.request.query_params.get('is_active')
        if search:
            qs = qs.filter(
                Q(ip_address__icontains=search)
                | Q(cidr_range__icontains=search)
                | Q(reason__icontains=search)
            )
        if is_active in ('true', '1', 'false', '0'):
            qs = qs.filter(is_active=is_active in ('true', '1'))
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target_ip = serializer.validated_data.get('ip_address')
        target_cidr = serializer.validated_data.get('cidr_range', '')
        _validate_ip_ban_target(request, target_ip, target_cidr)

        try:
            entry = serializer.save(added_by=request.user)
        except IntegrityError:
            return Response(
                {'detail': 'An IP blacklist entry for this IP/CIDR combination already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=False)
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.CREATE,
            entity_type='IPBlacklist',
            entity_id=entry.id,
            description=f"Added IP blacklist entry {entry.ip_address} {entry.cidr_range}".strip(),
            request=request,
        )
        return Response(IPBlacklistSerializer(entry).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        old_ip, old_cidr = instance.ip_address, instance.cidr_range

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        target_ip = serializer.validated_data.get('ip_address', old_ip)
        target_cidr = serializer.validated_data.get('cidr_range', old_cidr)
        _validate_ip_ban_target(request, target_ip, target_cidr)

        try:
            entry = serializer.save()
        except IntegrityError:
            return Response(
                {'detail': 'An IP blacklist entry for this IP/CIDR combination already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (old_ip, old_cidr) != (entry.ip_address, entry.cidr_range):
            _sync_entry_to_redis(old_ip, old_cidr, is_deleted=True)
        _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=not entry.is_active)
        AdminAuditLog.log_action(
            admin_user=request.user,
            action=AdminAuditLog.Actions.UPDATE,
            entity_type='IPBlacklist',
            entity_id=entry.id,
            description=f"Updated IP blacklist entry {entry.ip_address} {entry.cidr_range} (active={entry.is_active})".strip(),
            request=request,
        )
        return Response(IPBlacklistSerializer(entry).data)

    def perform_destroy(self, instance):
        entry_id, ip_addr, cidr = instance.id, instance.ip_address, instance.cidr_range
        instance.delete()
        _sync_entry_to_redis(ip_addr, cidr, is_deleted=True)
        AdminAuditLog.log_action(
            admin_user=self.request.user,
            action=AdminAuditLog.Actions.DELETE,
            entity_type='IPBlacklist',
            entity_id=entry_id,
            description=f"Removed IP blacklist entry {ip_addr} {cidr}".strip(),
            request=self.request,
        )
