"""
Billing API Views
=================
Public endpoints for plans, wallet, ledger, and top-up initialization/verification.
Admin endpoints are defined separately in admin_panel views.
"""

from decimal import Decimal
import json
import logging
import uuid
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.pagination import PageNumberPagination

from apps.billing.models import (
    SubscriptionPlan,
    CreditTopUpConfig,
    CreditLedger,
    PaymentTransaction,
    UserSubscription,
)
from apps.billing.serializers import (
    SubscriptionPlanSerializer,
    CreditTopUpConfigSerializer,
    UserWalletSerializer,
    CreditLedgerSerializer,
    TopUpInitializeSerializer,
    SubscribeInitializeSerializer,
)
from apps.billing.services import wallet
from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip
from apps.billing.services.fulfillment import (
    PaymentVerificationError,
    fulfill_successful_payment,
    handle_recurring_invoice_payment,
)
from apps.billing.services.paystack import (
    PaystackClient,
    PaystackError,
    verify_webhook_signature,
)

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# PUBLIC (Unauthenticated) ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

class PublicPlansView(generics.ListAPIView):
    """
    GET /billing/plans/
    Returns all active, non-archived subscription plans for the pricing page.
    Unauthenticated — available on the public homepage.
    """
    permission_classes = (permissions.AllowAny,)
    serializer_class = SubscriptionPlanSerializer
    queryset = SubscriptionPlan.objects.filter(
        is_active=True, is_archived=False
    ).order_by('sort_order')


class PublicTopUpConfigView(APIView):
    """
    GET /billing/topup/config/
    Returns the active top-up rate and available preset packs.
    Unauthenticated — displayed on pricing page alongside plans.
    """
    permission_classes = (permissions.AllowAny,)

    def get(self, request):
        config = (
            CreditTopUpConfig.objects.filter(is_active=True)
            .prefetch_related('packs')
            .order_by('-updated_at', 'id')
            .first()
        )
        if not config:
            return Response(
                {'detail': 'Credit top-ups are currently unavailable.'},
                status=status.HTTP_404_NOT_FOUND
            )
        return Response(CreditTopUpConfigSerializer(config).data)


# ─────────────────────────────────────────────────────────────────────────────
# AUTHENTICATED USER ENDPOINTS
# ─────────────────────────────────────────────────────────────────────────────

class WalletView(APIView):
    """
    GET /billing/wallet/
    Returns the active workspace owner's subscription status, credit balance, and plan
    (when workspace_id / X-Workspace-ID is provided and user is a member), or the
    user's own wallet otherwise.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        from apps.billing.services.enforcement import resolve_workspace_billing_context

        if request.query_params.get('scope') == 'personal':
            billing_user, workspace = request.user, None
        else:
            billing_user, workspace = resolve_workspace_billing_context(request)
        sub = wallet.get_or_create_subscription(billing_user or request.user)
        data = dict(UserWalletSerializer(sub).data)
        if workspace is not None:
            data['workspace_id'] = workspace.id
            data['workspace_name'] = workspace.name
            data['is_workspace_owner'] = workspace.owner_id == request.user.id
            data['billing_owner_email'] = workspace.owner.email if workspace.owner else request.user.email
        else:
            data['workspace_id'] = None
            data['workspace_name'] = None
            data['is_workspace_owner'] = True
            data['billing_owner_email'] = request.user.email
        return Response(data)


class LedgerPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        return Response({
            'count': self.page.paginator.count,
            'total_pages': self.page.paginator.num_pages,
            'current_page': self.page.number,
            'page_size': self.get_page_size(self.request),
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        })


class CreditLedgerView(generics.ListAPIView):
    """
    GET /billing/ledger/
    Returns the authenticated user's paginated credit transaction history.
    Supports filtering by entry_type query param.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = CreditLedgerSerializer
    pagination_class = LedgerPagination

    def get_queryset(self):
        qs = CreditLedger.objects.filter(user=self.request.user)
        entry_type = self.request.query_params.get('entry_type')
        if entry_type:
            qs = qs.filter(entry_type=entry_type)
        return qs


# ─────────────────────────────────────────────────────────────────────────────
# TOP-UP ENDPOINTS (Authenticated)
# ─────────────────────────────────────────────────────────────────────────────

def _enforce_user_rate_limit(user_id: int, scope: str, limit: int, window_seconds: int):
    allowed, _rem, retry_after = check_rate_limit(f'rl:{scope}:{user_id}', limit=limit, window_seconds=window_seconds)
    if not allowed:
        return Response(
            {'detail': 'Too many billing requests. Please wait before trying again.'},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={'Retry-After': str(retry_after)},
        )
    return None


def _verify_user_transaction(request, expected_type: str):
    """Shared verification flow for TopUpVerifyView and SubscribeVerifyView."""
    rl_resp = _enforce_user_rate_limit(request.user.id, 'billing_verify', limit=30, window_seconds=3600)
    if rl_resp is not None:
        return None, False, rl_resp

    reference = (request.data.get('reference') or '').strip()
    if not reference:
        return None, False, Response(
            {'detail': 'Transaction reference is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    txn = PaymentTransaction.objects.filter(
        reference=reference,
        user=request.user,
        transaction_type=expected_type,
    ).first()
    if not txn:
        return None, False, Response(
            {'detail': 'Transaction not found.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    # Short-circuit without hitting Paystack if already fulfilled
    if txn.status == PaymentTransaction.TransactionStatus.SUCCESS:
        return txn, False, None

    try:
        paystack_data = PaystackClient().verify_transaction(reference)
        txn, credited_now = fulfill_successful_payment(reference, paystack_data)
    except PaystackError as exc:
        return None, False, Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)
    except PaymentVerificationError as exc:
        return None, False, Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return txn, credited_now, None


class TopUpInitializeView(APIView):
    """
    POST /billing/topup/initialize/
    Validates the requested credit quantity, recalculates the price server-side,
    creates a PaymentTransaction, and returns a Paystack checkout URL.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        if not getattr(request.user, 'is_email_verified', False):
            return Response(
                {'detail': 'Please verify your email address before purchasing credits.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        rl_resp = _enforce_user_rate_limit(request.user.id, 'billing_init', limit=20, window_seconds=3600)
        if rl_resp is not None:
            return rl_resp

        serializer = TopUpInitializeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        credits_requested = serializer.validated_data['credits']
        callback_url = serializer.validated_data.get('callback_url', '')
        config = serializer._config
        pack = getattr(serializer, '_pack', None)

        # Server-side price calculation — NEVER trust client amount
        amount_kobo = pack.price_kobo if pack is not None else config.calculate_amount_kobo(credits_requested)
        reference = f"senti_topup_{request.user.id}_{uuid.uuid4().hex[:12]}"

        txn = PaymentTransaction.objects.create(
            user=request.user,
            reference=reference,
            transaction_type=PaymentTransaction.TransactionType.TOPUP,
            amount_kobo=amount_kobo,
            currency=config.currency,
            credits_purchased=credits_requested,
            status=PaymentTransaction.TransactionStatus.INITIALIZED,
        )

        try:
            gateway_data = PaystackClient().initialize_transaction(
                email=request.user.email,
                amount_kobo=amount_kobo,
                reference=reference,
                currency=config.currency,
                callback_url=callback_url,
                metadata={
                    'transaction_type': 'topup',
                    'user_id': request.user.id,
                    'credits': credits_requested,
                },
            )
        except PaystackError as exc:
            txn.status = PaymentTransaction.TransactionStatus.FAILED
            txn.save(update_fields=['status', 'updated_at'])
            return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({
            'reference': reference,
            'amount_kobo': amount_kobo,
            'amount_ngn': f"{(Decimal(amount_kobo) / Decimal(100)):.2f}",
            'currency': config.currency,
            'credits': credits_requested,
            'transaction_id': txn.id,
            'authorization_url': gateway_data.get('authorization_url', ''),
            'access_code': gateway_data.get('access_code', ''),
        }, status=status.HTTP_201_CREATED)


class TopUpVerifyView(APIView):
    """
    POST /billing/topup/verify/
    Verifies a Paystack payment server-to-server and credits the user atomically.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        txn, credited_now, err_resp = _verify_user_transaction(
            request, PaymentTransaction.TransactionType.TOPUP
        )
        if err_resp is not None:
            return err_resp

        sub = wallet.get_or_create_subscription(request.user)
        return Response({
            'verified': True,
            'reference': txn.reference,
            'credits_added': txn.credits_purchased if credited_now else 0,
            'already_processed': not credited_now,
            'credit_balance': sub.credit_balance,
            'wallet': UserWalletSerializer(sub).data,
        }, status=status.HTTP_200_OK)


# ─────────────────────────────────────────────────────────────────────────────
# SUBSCRIPTION ENDPOINTS (Authenticated)
# ─────────────────────────────────────────────────────────────────────────────

class SubscribeInitializeView(APIView):
    """
    POST /billing/subscribe/initialize/
    Validates the plan, creates a PaymentTransaction, and returns Paystack checkout URL.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        if not getattr(request.user, 'is_email_verified', False):
            return Response(
                {'detail': 'Please verify your email address before subscribing.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        rl_resp = _enforce_user_rate_limit(request.user.id, 'billing_init', limit=20, window_seconds=3600)
        if rl_resp is not None:
            return rl_resp

        serializer = SubscribeInitializeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        plan = serializer._plan
        callback_url = serializer.validated_data.get('callback_url', '')

        sub = wallet.get_or_create_subscription(request.user)
        if (
            sub.subscription_status == UserSubscription.SubscriptionStatus.ACTIVE
            and sub.plan_id == plan.id
            and not (sub.plan and sub.plan.is_free_trial)
        ):
            return Response(
                {'detail': 'You already have an active subscription to this plan.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reference = f"senti_sub_{request.user.id}_{uuid.uuid4().hex[:12]}"

        txn = PaymentTransaction.objects.create(
            user=request.user,
            reference=reference,
            transaction_type=PaymentTransaction.TransactionType.SUBSCRIPTION,
            amount_kobo=plan.price_kobo,
            currency=plan.currency,
            credits_purchased=plan.credits_per_cycle,
            plan=plan,
            status=PaymentTransaction.TransactionStatus.INITIALIZED,
        )

        try:
            gateway_data = PaystackClient().initialize_transaction(
                email=request.user.email,
                amount_kobo=plan.price_kobo,
                reference=reference,
                currency=plan.currency,
                callback_url=callback_url,
                plan_code=plan.paystack_plan_code or '',
                metadata={
                    'transaction_type': 'subscription',
                    'user_id': request.user.id,
                    'plan_id': plan.id,
                    'plan_slug': plan.slug,
                },
            )
        except PaystackError as exc:
            txn.status = PaymentTransaction.TransactionStatus.FAILED
            txn.save(update_fields=['status', 'updated_at'])
            return Response({'detail': str(exc)}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({
            'reference': reference,
            'amount_kobo': plan.price_kobo,
            'amount_ngn': f"{plan.price_ngn:.2f}",
            'currency': plan.currency,
            'plan': SubscriptionPlanSerializer(plan).data,
            'transaction_id': txn.id,
            'authorization_url': gateway_data.get('authorization_url', ''),
            'access_code': gateway_data.get('access_code', ''),
        }, status=status.HTTP_201_CREATED)


class SubscribeVerifyView(APIView):
    """
    POST /billing/subscribe/verify/
    Verifies subscription payment server-to-server and activates the plan atomically.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        txn, credited_now, err_resp = _verify_user_transaction(
            request, PaymentTransaction.TransactionType.SUBSCRIPTION
        )
        if err_resp is not None:
            return err_resp

        sub = wallet.get_or_create_subscription(request.user)
        return Response({
            'verified': True,
            'reference': txn.reference,
            'credits_added': txn.credits_purchased if credited_now else 0,
            'already_processed': not credited_now,
            'credit_balance': sub.credit_balance,
            'wallet': UserWalletSerializer(sub).data,
        }, status=status.HTTP_200_OK)


class CancelSubscriptionView(APIView):
    """
    POST /billing/subscribe/cancel/
    Cancels the user's active paid subscription on Paystack and locally. Remaining credits
    stay usable until current_period_end, after which rollover is forfeited.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        sub = UserSubscription.objects.select_related('plan').filter(user=request.user).first()
        if (
            not sub
            or sub.subscription_status != UserSubscription.SubscriptionStatus.ACTIVE
            or not sub.plan
            or sub.plan.is_free_trial
        ):
            return Response(
                {'detail': 'No active paid subscription to cancel.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sub_code = (sub.paystack_subscription_code or '').strip()
        email_token = (request.data.get('email_token') or '').strip()
        cust_enc = sub.paystack_customer_code_encrypted

        # Perform external Paystack HTTP calls outside DB row locks
        if not sub_code and getattr(settings, 'PAYSTACK_SECRET_KEY', '') and cust_enc:
            try:
                from apps.billing.encryption import field_encryptor, DecryptionError
                if field_encryptor.is_configured():
                    cust_code = field_encryptor.decrypt(cust_enc)
                    subs = PaystackClient().list_subscriptions_for_customer(cust_code)
                    if isinstance(subs, list):
                        for item in subs:
                            if item.get('status') in ('active', 'non-renewing') and item.get('subscription_code'):
                                sub_code = item['subscription_code']
                                email_token = email_token or (item.get('email_token') or '').strip()
                                break
            except (PaystackError, DecryptionError) as exc:
                logger.warning("Paystack subscription lookup failed during cancel for %s: %s", request.user.email, exc)
                return Response(
                    {'detail': 'Unable to verify subscription state with Paystack. Please try again.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

        if sub_code:
            client = PaystackClient()
            try:
                if not email_token:
                    sub_details = client.fetch_subscription(sub_code)
                    email_token = (sub_details.get('email_token') or '').strip()
                if not email_token:
                    return Response(
                        {'detail': 'Unable to retrieve Paystack cancellation token. Please try again shortly.'},
                        status=status.HTTP_502_BAD_GATEWAY,
                    )
                client.disable_subscription(sub_code, email_token)
            except PaystackError as exc:
                logger.warning("Paystack disable_subscription failed for %s: %s", sub_code, exc)
                return Response(
                    {'detail': 'Unable to cancel recurring billing with Paystack. Please try again.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

        with transaction.atomic():
            sub = wallet._lock_subscription(request.user)
            if sub_code and not sub.paystack_subscription_code:
                sub.paystack_subscription_code = sub_code
            sub.subscription_status = UserSubscription.SubscriptionStatus.CANCELLED
            sub.cancelled_at = timezone.now()
            sub.save(update_fields=['subscription_status', 'cancelled_at', 'paystack_subscription_code', 'updated_at'])
        return Response({
            'cancelled': True,
            'subscription_status': sub.subscription_status,
            'credit_balance': sub.credit_balance,
            'detail': 'Subscription cancelled. Remaining credits remain available until the end of your current period.',
            'wallet': UserWalletSerializer(sub).data,
        }, status=status.HTTP_200_OK)


@method_decorator(csrf_exempt, name='dispatch')
class PaystackWebhookView(APIView):
    """
    POST /billing/webhooks/paystack/
    Receives Paystack webhook events.
    Verifies raw-body HMAC-SHA512 signature (with 300s replay protection) BEFORE JSON parsing.
    """
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    def post(self, request):
        if getattr(settings, 'PAYSTACK_WEBHOOK_ALLOWLIST_ENABLED', False):
            allowed_ips = set(getattr(settings, 'PAYSTACK_WEBHOOK_IPS', []))
            client_ip = get_client_ip(request)
            if client_ip not in allowed_ips:
                logger.warning("Rejected Paystack webhook from unauthorized IP: %s", client_ip)
                return Response({'detail': 'Forbidden'}, status=status.HTTP_403_FORBIDDEN)

        raw_body = request.body
        if not verify_webhook_signature(raw_body, dict(request.headers)):
            logger.warning("Rejected Paystack webhook with invalid or stale signature.")
            return Response({'detail': 'Invalid signature'}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            payload = json.loads(raw_body.decode('utf-8'))
        except (ValueError, UnicodeDecodeError):
            return Response({'detail': 'Invalid JSON payload'}, status=status.HTTP_400_BAD_REQUEST)

        event = payload.get('event', '')
        data = payload.get('data') or {}

        if event == 'charge.success':
            reference = data.get('reference') or ''
            if reference:
                try:
                    if PaymentTransaction.objects.filter(reference=reference).exists():
                        fulfill_successful_payment(reference, data)
                    else:
                        handle_recurring_invoice_payment(data)
                except PaymentVerificationError as exc:
                    # Permanent business rejection — return 200 so Paystack does not endlessly retry
                    logger.warning("Webhook fulfillment rejected for %s: %s", reference, exc)
                    return Response({'status': 'ignored', 'detail': str(exc)}, status=status.HTTP_200_OK)

        elif event == 'subscription.create':
            sub_code = data.get('subscription_code') or ''
            customer_email = (data.get('customer') or {}).get('email', '').strip().lower()
            plan_code = (
                (data.get('plan') or {}).get('plan_code')
                if isinstance(data.get('plan'), dict)
                else data.get('plan')
            ) or ''
            if sub_code and customer_email:
                qs = UserSubscription.objects.filter(user__email__iexact=customer_email)
                if plan_code:
                    qs = qs.filter(plan__paystack_plan_code=plan_code)
                qs.update(paystack_subscription_code=sub_code)

        elif event == 'subscription.disable':
            sub_code = data.get('subscription_code') or ''
            if sub_code:
                UserSubscription.objects.filter(
                    paystack_subscription_code=sub_code,
                    subscription_status__in=[
                        UserSubscription.SubscriptionStatus.ACTIVE,
                        UserSubscription.SubscriptionStatus.PAST_DUE,
                    ],
                ).update(
                    subscription_status=UserSubscription.SubscriptionStatus.CANCELLED,
                    cancelled_at=timezone.now(),
                )

        elif event == 'invoice.payment_failed':
            sub_code = (
                (data.get('subscription') or {}).get('subscription_code')
                if isinstance(data.get('subscription'), dict)
                else data.get('subscription_code')
            ) or ''
            if sub_code:
                UserSubscription.objects.filter(
                    paystack_subscription_code=sub_code,
                    subscription_status=UserSubscription.SubscriptionStatus.ACTIVE,
                ).update(subscription_status=UserSubscription.SubscriptionStatus.PAST_DUE)

        elif event in ('refund.processed', 'charge.dispute.create'):
            reference = data.get('transaction_reference') or data.get('reference') or ''
            if reference:
                with transaction.atomic():
                    txn = (
                        PaymentTransaction.objects.select_for_update()
                        .select_related('user', 'plan')
                        .filter(
                            reference=reference,
                            status=PaymentTransaction.TransactionStatus.SUCCESS,
                        )
                        .first()
                    )
                    if txn:
                        txn.status = PaymentTransaction.TransactionStatus.REVERSED
                        txn.save(update_fields=['status'])

                        credits_to_revoke = int(txn.credits_purchased or 0)
                        if credits_to_revoke > 0 and txn.user_id:
                            wallet.revoke_up_to(
                                user=txn.user,
                                max_amount=credits_to_revoke,
                                entry_type=CreditLedger.EntryType.REFUND,
                                description=f"Payment reversal ({event}) for reference {reference}",
                                reference=f"reversal_{reference}",
                            )
                        if txn.transaction_type == PaymentTransaction.TransactionType.SUBSCRIPTION and txn.user_id:
                            UserSubscription.objects.filter(
                                user=txn.user,
                                subscription_status__in=[
                                    UserSubscription.SubscriptionStatus.ACTIVE,
                                    UserSubscription.SubscriptionStatus.PAST_DUE,
                                ],
                            ).update(
                                subscription_status=UserSubscription.SubscriptionStatus.CANCELLED,
                                cancelled_at=timezone.now(),
                            )

        return Response({'status': 'ok'}, status=status.HTTP_200_OK)
