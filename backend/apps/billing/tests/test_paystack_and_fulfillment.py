"""
Phase 3 Paystack, Fulfillment, Webhook Security, Top-Up & Rollover Tests
========================================================================
"""

from datetime import timedelta
import hashlib
import hmac
import json
import time
from unittest.mock import patch

from cryptography.fernet import Fernet
from django.core.management import call_command
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.billing.encryption import field_encryptor
from apps.billing.models import (
    CreditLedger,
    PaymentTransaction,
    SubscriptionPlan,
    UserSubscription,
)
from apps.billing.services.paystack import verify_webhook_signature
from apps.billing.services.wallet import add_credits
from apps.billing.tasks import expire_lapsed_subscriptions

User = get_user_model()
TEST_FERNET_KEY = Fernet.generate_key().decode()


@override_settings(
    PAYSTACK_SECRET_KEY='sk_test_secret_123',
    PAYSTACK_WEBHOOK_SECRET='whsec_test_123',
    FIELD_ENCRYPTION_KEY=TEST_FERNET_KEY,
)
class PaystackWebhookSignatureTests(TestCase):
    def test_timestamped_paystack_signature_valid(self):
        body = b'{"event":"charge.success","data":{"reference":"ref_1"}}'
        now = 1700000000
        signed = f"{now}.".encode() + body
        sig = hmac.new(b'whsec_test_123', signed, hashlib.sha512).hexdigest()
        headers = {'Paystack-Signature': f't={now},v1={sig}'}
        self.assertTrue(verify_webhook_signature(body, headers, now_ts=now + 10))

    def test_timestamped_paystack_signature_rejects_replay(self):
        body = b'{"event":"charge.success"}'
        old_ts = 1700000000
        signed = f"{old_ts}.".encode() + body
        sig = hmac.new(b'whsec_test_123', signed, hashlib.sha512).hexdigest()
        headers = {'Paystack-Signature': f't={old_ts},v1={sig}'}
        self.assertFalse(verify_webhook_signature(body, headers, now_ts=old_ts + 301))

    def test_legacy_x_paystack_signature_valid_and_tamper_rejected(self):
        body = b'{"event":"charge.success"}'
        sig = hmac.new(b'whsec_test_123', body, hashlib.sha512).hexdigest()
        self.assertTrue(verify_webhook_signature(body, {'x-paystack-signature': sig}))
        self.assertFalse(verify_webhook_signature(body + b' ', {'x-paystack-signature': sig}))


@override_settings(
    PAYSTACK_SECRET_KEY='sk_test_secret_123',
    PAYSTACK_WEBHOOK_SECRET='whsec_test_123',
    FIELD_ENCRYPTION_KEY=TEST_FERNET_KEY,
)
class TopUpAndSubscriptionFlowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='buyer',
            email='buyer@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )

    def test_topup_initialize_verify_and_idempotency(self):
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/abc',
            'access_code': 'ac_123',
        }):
            init_res = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 25}, format='json')
        self.assertEqual(init_res.status_code, status.HTTP_201_CREATED)
        ref = init_res.data['reference']
        self.assertEqual(init_res.data['amount_kobo'], 35000)
        self.assertEqual(init_res.data['authorization_url'], 'https://checkout.paystack.com/abc')

        # Server-to-server verify
        with patch('apps.billing.views.PaystackClient.verify_transaction', return_value={
            'status': 'success',
            'amount': 35000,
            'currency': 'NGN',
            'reference': ref,
        }):
            ver1 = self.client.post('/api/v1/billing/topup/verify/', {'reference': ref}, format='json')
            ver2 = self.client.post('/api/v1/billing/topup/verify/', {'reference': ref}, format='json')

        self.assertEqual(ver1.status_code, status.HTTP_200_OK)
        self.assertEqual(ver1.data['credits_added'], 25)
        self.assertFalse(ver1.data['already_processed'])

        # Second verify must be idempotent (no double-crediting)
        self.assertEqual(ver2.status_code, status.HTTP_200_OK)
        self.assertEqual(ver2.data['credits_added'], 0)
        self.assertTrue(ver2.data['already_processed'])

        sub = UserSubscription.objects.get(user=self.user)
        self.assertEqual(sub.credit_balance, 25)
        self.assertEqual(sub.topup_credits, 25)

    def test_currency_substitution_attack_rejected(self):
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/abc',
            'access_code': 'ac_123',
        }):
            init_res = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 10}, format='json')
        ref = init_res.data['reference']

        with patch('apps.billing.views.PaystackClient.verify_transaction', return_value={
            'status': 'success',
            'amount': 14000,
            'currency': 'GHS',  # Currency substitution attempt
            'reference': ref,
        }):
            ver = self.client.post('/api/v1/billing/topup/verify/', {'reference': ref}, format='json')
        self.assertEqual(ver.status_code, status.HTTP_400_BAD_REQUEST)
        from apps.billing.services.wallet import get_balance
        self.assertEqual(get_balance(self.user), 0)

    def test_subscription_activation_rollover_and_expiry_forfeit(self):
        pro = SubscriptionPlan.objects.get(slug='pro')
        premium = SubscriptionPlan.objects.get(slug='premium')
        self.client.force_authenticate(user=self.user)

        # Give user 100 non-expiring topup credits + 200 active pro credits
        add_credits(self.user, 100, CreditLedger.EntryType.TOPUP, 'Topup')
        sub = UserSubscription.objects.get(user=self.user)
        sub.plan = pro
        sub.subscription_status = UserSubscription.SubscriptionStatus.ACTIVE
        sub.current_period_start = timezone.now() - timedelta(days=20)
        sub.current_period_end = timezone.now() + timedelta(days=10)
        sub.save()
        add_credits(self.user, 200, CreditLedger.EntryType.SUBSCRIPTION_RENEWAL, 'Pro cycle')

        # Upgrade/renew while active -> 200 subscription_credits roll over + 10,000 Premium credits
        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/sub',
            'access_code': 'ac_sub',
        }):
            init_res = self.client.post('/api/v1/billing/subscribe/initialize/', {'plan_id': premium.id}, format='json')
        self.assertEqual(init_res.status_code, status.HTTP_201_CREATED)
        ref = init_res.data['reference']

        with patch('apps.billing.views.PaystackClient.verify_transaction', return_value={
            'status': 'success',
            'amount': premium.price_kobo,
            'currency': 'NGN',
            'reference': ref,
            'customer': {'customer_code': 'CUS_test_123'},
            'authorization': {'authorization_code': 'AUTH_secret_456'},
        }):
            ver = self.client.post('/api/v1/billing/subscribe/verify/', {'reference': ref}, format='json')
        self.assertEqual(ver.status_code, status.HTTP_200_OK)

        sub.refresh_from_db()
        self.assertEqual(sub.subscription_credits, 10200)
        self.assertEqual(sub.topup_credits, 100)
        self.assertEqual(sub.credit_balance, 10300)
        self.assertEqual(field_encryptor.decrypt(sub.paystack_authorization_code_encrypted), 'AUTH_secret_456')

        # Cancel & expire -> subscription_credits forfeited, topup_credits preserved
        with patch('apps.billing.views.PaystackClient.list_subscriptions_for_customer', return_value=[]):
            cancel_res = self.client.post('/api/v1/billing/subscribe/cancel/')
        self.assertEqual(cancel_res.status_code, status.HTTP_200_OK)
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_status, UserSubscription.SubscriptionStatus.CANCELLED)

        sub.current_period_end = timezone.now() - timedelta(minutes=1)
        sub.save(update_fields=['current_period_end'])
        expired_count = expire_lapsed_subscriptions()
        self.assertEqual(expired_count, 1)

        sub.refresh_from_db()
        self.assertEqual(sub.subscription_status, UserSubscription.SubscriptionStatus.EXPIRED)
        self.assertEqual(sub.subscription_credits, 0)
        self.assertEqual(sub.topup_credits, 100)
        self.assertEqual(sub.credit_balance, 100)

    def test_webhook_charge_success_credits_idempotently(self):
        txn = PaymentTransaction.objects.create(
            user=self.user,
            reference='senti_topup_wh_1',
            transaction_type=PaymentTransaction.TransactionType.TOPUP,
            amount_kobo=14000,
            currency='NGN',
            credits_purchased=10,
            status=PaymentTransaction.TransactionStatus.INITIALIZED,
        )
        payload = {
            'event': 'charge.success',
            'data': {
                'reference': txn.reference,
                'status': 'success',
                'amount': 14000,
                'currency': 'NGN',
            },
        }
        raw_body = json.dumps(payload).encode('utf-8')
        ts = int(time.time())
        sig = hmac.new(b'whsec_test_123', f"{ts}.".encode() + raw_body, hashlib.sha512).hexdigest()

        res = self.client.post(
            '/api/v1/billing/webhooks/paystack/',
            data=raw_body,
            content_type='application/json',
            HTTP_PAYSTACK_SIGNATURE=f't={ts},v1={sig}',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(UserSubscription.objects.get(user=self.user).credit_balance, 10)

    def test_webhook_subscription_create_and_disable(self):
        pro = SubscriptionPlan.objects.get(slug='pro')
        sub = UserSubscription.objects.create(
            user=self.user,
            plan=pro,
            subscription_status=UserSubscription.SubscriptionStatus.ACTIVE,
            credit_balance=5000,
            subscription_credits=5000,
        )

        # 1. subscription.create saves paystack_subscription_code
        create_payload = json.dumps({
            'event': 'subscription.create',
            'data': {
                'subscription_code': 'SUB_xyz999',
                'customer': {'email': self.user.email},
            },
        }).encode('utf-8')
        sig1 = hmac.new(b'whsec_test_123', create_payload, hashlib.sha512).hexdigest()
        res1 = self.client.post(
            '/api/v1/billing/webhooks/paystack/',
            data=create_payload,
            content_type='application/json',
            HTTP_X_PAYSTACK_SIGNATURE=sig1,
        )
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        sub.refresh_from_db()
        self.assertEqual(sub.paystack_subscription_code, 'SUB_xyz999')

        # 2. subscription.disable cancels active subscription
        disable_payload = json.dumps({
            'event': 'subscription.disable',
            'data': {'subscription_code': 'SUB_xyz999'},
        }).encode('utf-8')
        sig2 = hmac.new(b'whsec_test_123', disable_payload, hashlib.sha512).hexdigest()
        res2 = self.client.post(
            '/api/v1/billing/webhooks/paystack/',
            data=disable_payload,
            content_type='application/json',
            HTTP_X_PAYSTACK_SIGNATURE=sig2,
        )
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_status, UserSubscription.SubscriptionStatus.CANCELLED)

    @override_settings(PAYSTACK_WEBHOOK_ALLOWLIST_ENABLED=True, PAYSTACK_WEBHOOK_IPS=['52.31.139.75'])
    def test_webhook_ip_allowlist_blocks_unauthorized_ip(self):
        body = b'{"event":"charge.success","data":{}}'
        sig = hmac.new(b'whsec_test_123', body, hashlib.sha512).hexdigest()
        res = self.client.post(
            '/api/v1/billing/webhooks/paystack/',
            data=body,
            content_type='application/json',
            HTTP_X_PAYSTACK_SIGNATURE=sig,
            REMOTE_ADDR='1.2.3.4',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_reversed_transaction_cannot_be_fulfilled(self):
        txn = PaymentTransaction.objects.create(
            user=self.user,
            reference='senti_topup_rev_1',
            transaction_type=PaymentTransaction.TransactionType.TOPUP,
            amount_kobo=14000,
            currency='NGN',
            credits_purchased=10,
            status=PaymentTransaction.TransactionStatus.REVERSED,
        )
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.PaystackClient.verify_transaction', return_value={
            'status': 'success',
            'amount': 14000,
            'currency': 'NGN',
            'reference': txn.reference,
        }):
            res = self.client.post('/api/v1/billing/topup/verify/', {'reference': txn.reference}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_topup_initialize_rate_limited(self):
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.check_rate_limit', return_value=(False, 0, 60)):
            res = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 10}, format='json')
        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
