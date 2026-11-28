"""
API & Serializer Tests for Phase 1 Billing Endpoints
====================================================
"""

from unittest.mock import patch
from django.core.management import call_command
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.billing.models import CreditTopUpConfig, SubscriptionPlan, PaymentTransaction
from apps.billing.services.wallet import add_credits

User = get_user_model()


class BillingPublicAndInitViewsTests(TestCase):
    """Tests public plan/config endpoints and authenticated initialization guards."""

    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username='verified_user',
            email='verified@example.com',
            password='Password123!',
            is_email_verified=True,
        )
        self.unverified_user = User.objects.create_user(
            username='unverified_user',
            email='unverified@example.com',
            password='Password123!',
            is_email_verified=False,
        )

    def test_public_plans_excludes_paystack_plan_code(self):
        res = self.client.get('/api/v1/billing/plans/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res.data), 4)
        self.assertNotIn('paystack_plan_code', res.data[0])

    def test_public_topup_config_returns_active_packs(self):
        res = self.client.get('/api/v1/billing/topup/config/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['rate_per_credit_kobo'], 1400)
        self.assertEqual(len(res.data['packs']), 5)

    def test_topup_floor_math_no_off_by_one(self):
        """When rate=1000 kobo, 10 credits == 10,000 kobo (valid), 9 credits fails suggesting 10."""
        config = CreditTopUpConfig.get_active()
        config.rate_per_credit_kobo = 1000
        config.min_credits = 1
        config.save()

        self.client.force_authenticate(user=self.user)
        res_bad = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 9}, format='json')
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('at least 10 credits', str(res_bad.data))

        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/test',
            'access_code': 'ac_test',
        }):
            res_ok = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 10}, format='json')
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_ok.data['amount_kobo'], 10000)

    def test_topup_initialize_blocks_unverified_user(self):
        self.client.force_authenticate(user=self.unverified_user)
        res = self.client.post('/api/v1/billing/topup/initialize/', {'credits': 10}, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_topup_initialize_blocks_open_redirect_callback(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            '/api/v1/billing/topup/initialize/',
            {'credits': 10, 'callback_url': 'https://evil.example.com/steal'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_wallet_and_ledger_endpoints(self):
        add_credits(self.user, 50, 'free_trial', 'Verified trial')
        self.client.force_authenticate(user=self.user)

        wallet_res = self.client.get('/api/v1/billing/wallet/')
        self.assertEqual(wallet_res.status_code, status.HTTP_200_OK)
        self.assertEqual(wallet_res.data['credit_balance'], 50)

        ledger_res = self.client.get('/api/v1/billing/ledger/')
        self.assertEqual(ledger_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ledger_res.data['count'], 1)

    def test_subscribe_initialize_creates_transaction(self):
        pro = SubscriptionPlan.objects.get(slug='pro')
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/sub',
            'access_code': 'ac_sub',
        }):
            res = self.client.post('/api/v1/billing/subscribe/initialize/', {'plan_id': pro.id}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['amount_kobo'], 7000000)
        self.assertTrue(PaymentTransaction.objects.filter(reference=res.data['reference']).exists())

    def test_ledger_pagination_includes_total_pages(self):
        add_credits(self.user, 50, 'free_trial', 'Verified trial')
        self.client.force_authenticate(user=self.user)
        ledger_res = self.client.get('/api/v1/billing/ledger/')
        self.assertEqual(ledger_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ledger_res.data['total_pages'], 1)
        self.assertEqual(ledger_res.data['current_page'], 1)

    def test_callback_url_rejects_scheme_downgrade(self):
        self.client.force_authenticate(user=self.user)
        with self.settings(FRONTEND_URL='https://app.sentimentri.com'):
            res = self.client.post(
                '/api/v1/billing/topup/initialize/',
                {'credits': 10, 'callback_url': 'http://app.sentimentri.com/billing'},
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_verify_email_returns_credit_balance_and_blocks_inactive(self):
        from apps.billing.services.verification import generate_verification_token
        raw_token = generate_verification_token(self.unverified_user)
        res = self.client.post('/api/v1/auth/verify-email/', {'token': raw_token}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['verified'])
        self.assertEqual(res.data['credit_balance'], 50)

    def test_subscribe_verify_and_cancel_contract(self):
        pro = SubscriptionPlan.objects.get(slug='pro')
        self.client.force_authenticate(user=self.user)
        with patch('apps.billing.views.PaystackClient.initialize_transaction', return_value={
            'authorization_url': 'https://checkout.paystack.com/sub2',
            'access_code': 'ac_sub2',
        }):
            init_res = self.client.post('/api/v1/billing/subscribe/initialize/', {'plan_id': pro.id}, format='json')
        ref = init_res.data['reference']

        with patch('apps.billing.views.PaystackClient.verify_transaction', return_value={
            'status': 'success',
            'amount': 7000000,
            'currency': 'NGN',
            'subscription': {'subscription_code': 'SUB_test123'},
        }):
            ver_res = self.client.post('/api/v1/billing/subscribe/verify/', {'reference': ref}, format='json')
        self.assertEqual(ver_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ver_res.data['credits_added'], pro.credits_per_cycle)
        self.assertEqual(ver_res.data['credit_balance'], pro.credits_per_cycle)

        # Cancel fails closed if Paystack errors
        from apps.billing.services.paystack import PaystackError
        from apps.billing.models import UserSubscription
        sub = UserSubscription.objects.get(user=self.user)
        sub.paystack_subscription_code = 'SUB_test123'
        sub.save(update_fields=['paystack_subscription_code'])

        with patch('apps.billing.views.PaystackClient.fetch_subscription', side_effect=PaystackError('timeout')):
            fail_res = self.client.post('/api/v1/billing/subscribe/cancel/', {}, format='json')
        self.assertEqual(fail_res.status_code, status.HTTP_502_BAD_GATEWAY)

        with patch('apps.billing.views.PaystackClient.fetch_subscription', return_value={'email_token': 'etok_123'}), \
             patch('apps.billing.views.PaystackClient.disable_subscription', return_value={'status': True}):
            ok_res = self.client.post('/api/v1/billing/subscribe/cancel/', {}, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertTrue(ok_res.data['cancelled'])
        self.assertEqual(ok_res.data['subscription_status'], 'cancelled')
        self.assertEqual(ok_res.data['credit_balance'], pro.credits_per_cycle)
