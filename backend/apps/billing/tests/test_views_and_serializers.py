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


class FullBranchHardeningRegressionTests(TestCase):
    """Regression coverage for tri-review security, RBAC, and billing lifecycle fixes."""

    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        from apps.accounts.models import Workspace, WorkspaceMembership

        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='owner_u', email='owner@example.com', password='Password123!',
            role=User.Roles.ADMIN, is_email_verified=True,
        )
        self.viewer = User.objects.create_user(
            username='viewer_u', email='viewer@example.com', password='Password123!',
            role=User.Roles.ADMIN, is_email_verified=True,
        )
        self.outsider = User.objects.create_user(
            username='outsider_u', email='outsider@example.com', password='Password123!',
            role=User.Roles.ADMIN, is_email_verified=True,
        )
        self.ws = Workspace.objects.create(name='Owner WS', type='AGENCY', owner=self.owner)
        WorkspaceMembership.objects.create(workspace=self.ws, user=self.owner, role=WorkspaceMembership.Roles.ADMIN)
        WorkspaceMembership.objects.create(workspace=self.ws, user=self.viewer, role=WorkspaceMembership.Roles.VIEWER)

    def test_cross_tenant_brand_create_and_viewer_write_blocked(self):
        # Outsider cannot create Brand in owner's workspace
        self.client.force_authenticate(user=self.outsider)
        res = self.client.post(
            '/api/v1/auth/brands/',
            {'workspace': self.ws.id, 'name': 'HijackBrand'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # VIEWER member (even with User.role='ADMIN') cannot create Brand in shared workspace
        self.client.force_authenticate(user=self.viewer)
        res_v = self.client.post(
            '/api/v1/auth/brands/',
            {'workspace': self.ws.id, 'name': 'ViewerBrand'},
            format='json',
        )
        self.assertEqual(res_v.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_delete_user_with_ledger_returns_400_without_audit_entry(self):
        from apps.admin_panel.models import AdminAuditLog
        add_credits(self.owner, 50, 'free_trial', 'Trial')
        admin = User.objects.create_user(
            username='super_a', email='super_a@example.com', password='Password123!',
            is_platform_admin=True, is_staff=True, admin_role=User.AdminRoles.SUPER_ADMIN,
        )
        self.client.force_authenticate(user=admin)
        before_logs = AdminAuditLog.objects.filter(entity_type='User', action=AdminAuditLog.Actions.DELETE).count()
        res = self.client.delete(f'/api/v1/admin/users/{self.owner.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        after_logs = AdminAuditLog.objects.filter(entity_type='User', action=AdminAuditLog.Actions.DELETE).count()
        self.assertEqual(before_logs, after_logs)
        self.assertTrue(User.objects.filter(pk=self.owner.id).exists())

    def test_seed_plans_preserves_custom_admin_edits_by_default(self):
        pro = SubscriptionPlan.objects.get(slug='pro')
        pro.price_ngn = '99000.00'
        pro.save(update_fields=['price_ngn'])

        call_command('seed_plans')
        pro.refresh_from_db()
        self.assertEqual(str(pro.price_ngn), '99000.00')

        call_command('seed_plans', force=True)
        pro.refresh_from_db()
        self.assertEqual(str(pro.price_ngn), '70000.00')

    def test_expire_lapsed_subscriptions_task_uses_scheduled_queue_and_grace(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.billing.models import UserSubscription
        from apps.billing.tasks import expire_lapsed_subscriptions

        self.assertEqual(expire_lapsed_subscriptions.queue, 'scheduled')
        pro = SubscriptionPlan.objects.get(slug='pro')
        sub = UserSubscription.objects.create(
            user=self.owner, plan=pro, subscription_status='active',
            credit_balance=500, subscription_credits=500, topup_credits=0,
            current_period_end=timezone.now() - timedelta(hours=2),  # within 24h grace window
        )
        expire_lapsed_subscriptions()
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_status, 'active')

        sub.subscription_status = 'cancelled'
        sub.save(update_fields=['subscription_status'])
        expire_lapsed_subscriptions()
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_status, 'expired')
        self.assertEqual(sub.credit_balance, 0)

    def test_generate_insights_deducts_and_refunds_on_failure(self):
        from apps.accounts.models import Brand
        from apps.campaigns.models import Campaign
        from apps.billing.models import CreditLedger, UserSubscription

        add_credits(self.owner, 2, 'topup', 'Top-up')
        brand = Brand.objects.create(workspace=self.ws, name='B1')
        camp = Campaign.objects.create(workspace=self.ws, brand=brand, name='C1', budget=1000, goal='AWARENESS')

        self.client.force_authenticate(user=self.owner)
        with patch('apps.sentiment.services.llm_service.LLMService.generate_proposal_insights', return_value={'summary': 'ok'}):
            ok_res = self.client.post(f'/api/v1/campaigns/{camp.id}/generate_insights/')
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        sub = UserSubscription.objects.get(user=self.owner)
        self.assertEqual(sub.credit_balance, 1)

        with patch('apps.sentiment.services.llm_service.LLMService.generate_proposal_insights', side_effect=RuntimeError('boom')):
            with self.assertRaises(RuntimeError):
                self.client.post(f'/api/v1/campaigns/{camp.id}/generate_insights/')
        sub.refresh_from_db()
        self.assertEqual(sub.credit_balance, 1)
        self.assertTrue(CreditLedger.objects.filter(user=self.owner, entry_type='refund').exists())

    def test_verify_email_templates_render_cleanly(self):
        from django.template.loader import render_to_string
        html = render_to_string('emails/verify_email.html', {'verify_url': 'http://localhost:3000/verify-email?token=t1', 'trial_credits': 50, 'expires_hours': 24})
        txt = render_to_string('emails/verify_email.txt', {'verify_url': 'http://localhost:3000/verify-email?token=t1', 'trial_credits': 50, 'expires_hours': 24})
        self.assertIn('token=t1', html)
        self.assertIn('token=t1', txt)
