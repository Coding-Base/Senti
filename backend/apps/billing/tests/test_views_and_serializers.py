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
