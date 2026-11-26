"""
Billing API Views
=================
Public endpoints for plans, wallet, ledger, and top-up initialization/verification.
Admin endpoints are defined separately in admin_panel views.
"""

from decimal import Decimal
import logging
import uuid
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
    Returns the user's subscription status, credit balance, and active plan.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        sub = wallet.get_or_create_subscription(request.user)
        return Response(UserWalletSerializer(sub).data)


class LedgerPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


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

        serializer = TopUpInitializeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        credits_requested = serializer.validated_data['credits']
        config = serializer._config

        # Server-side price calculation — NEVER trust client amount
        amount_kobo = config.calculate_amount_kobo(credits_requested)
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

        # Initialize Paystack transaction (Phase 3 will add actual Paystack API call)
        return Response({
            'reference': reference,
            'amount_kobo': amount_kobo,
            'amount_ngn': f"{(Decimal(amount_kobo) / Decimal(100)):.2f}",
            'currency': config.currency,
            'credits': credits_requested,
            'transaction_id': txn.id,
        }, status=status.HTTP_201_CREATED)


class TopUpVerifyView(APIView):
    """
    POST /billing/topup/verify/
    Verifies a Paystack payment and credits the user atomically.
    Full implementation in Phase 3.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        reference = request.data.get('reference')
        if not reference:
            return Response(
                {'detail': 'Transaction reference is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Phase 3: Paystack verification + atomic crediting
        return Response(
            {'detail': 'Payment verification will be implemented in Phase 3.'},
            status=status.HTTP_501_NOT_IMPLEMENTED
        )


# ─────────────────────────────────────────────────────────────────────────────
# SUBSCRIPTION ENDPOINTS (Authenticated)
# ─────────────────────────────────────────────────────────────────────────────

class SubscribeInitializeView(APIView):
    """
    POST /billing/subscribe/initialize/
    Validates the plan, creates a PaymentTransaction, and returns Paystack checkout URL.
    Full Paystack integration in Phase 3.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        if not getattr(request.user, 'is_email_verified', False):
            return Response(
                {'detail': 'Please verify your email address before subscribing.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = SubscribeInitializeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        plan = serializer._plan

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

        return Response({
            'reference': reference,
            'amount_kobo': plan.price_kobo,
            'amount_ngn': f"{plan.price_ngn:.2f}",
            'currency': plan.currency,
            'plan': SubscriptionPlanSerializer(plan).data,
            'transaction_id': txn.id,
        }, status=status.HTTP_201_CREATED)


class SubscribeVerifyView(APIView):
    """
    POST /billing/subscribe/verify/
    Verifies subscription payment and activates the plan.
    Full implementation in Phase 3.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        return Response(
            {'detail': 'Subscription verification will be implemented in Phase 3.'},
            status=status.HTTP_501_NOT_IMPLEMENTED
        )
