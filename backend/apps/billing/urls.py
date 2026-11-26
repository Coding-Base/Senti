from django.urls import path
from apps.billing.views import (
    PublicPlansView,
    PublicTopUpConfigView,
    WalletView,
    CreditLedgerView,
    TopUpInitializeView,
    TopUpVerifyView,
    SubscribeInitializeView,
    SubscribeVerifyView,
    CancelSubscriptionView,
    PaystackWebhookView,
)

urlpatterns = [
    # Public (unauthenticated)
    path('plans/', PublicPlansView.as_view(), name='billing-plans'),
    path('topup/config/', PublicTopUpConfigView.as_view(), name='billing-topup-config'),

    # Authenticated user endpoints
    path('wallet/', WalletView.as_view(), name='billing-wallet'),
    path('ledger/', CreditLedgerView.as_view(), name='billing-ledger'),

    # Top-up flow
    path('topup/initialize/', TopUpInitializeView.as_view(), name='billing-topup-initialize'),
    path('topup/verify/', TopUpVerifyView.as_view(), name='billing-topup-verify'),

    # Subscription flow
    path('subscribe/initialize/', SubscribeInitializeView.as_view(), name='billing-subscribe-initialize'),
    path('subscribe/verify/', SubscribeVerifyView.as_view(), name='billing-subscribe-verify'),
    path('subscribe/cancel/', CancelSubscriptionView.as_view(), name='billing-subscribe-cancel'),

    # Paystack webhook
    path('webhooks/paystack/', PaystackWebhookView.as_view(), name='billing-paystack-webhook'),
]
