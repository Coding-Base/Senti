"""
Phase 5 Admin Billing, Plans, Wallet & Anti-Abuse RBAC Tests
=============================================================
"""

from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.admin_panel.models import AdminAuditLog
from apps.billing.models import (
    BlockedEmailDomain,
    CreditLedger,
    CreditTopUpConfig,
    CreditTopUpPack,
    IPBlacklist,
    SubscriptionPlan,
)
from apps.billing.services.wallet import get_balance

User = get_user_model()


class AdminBillingRBACTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()
        self.regular_user = User.objects.create_user(
            username='regular_user',
            email='regular@example.com',
            password='StrongPassword123!',
            role=User.Roles.ADMIN,
            is_platform_admin=False,
        )
        self.support_admin = User.objects.create_user(
            username='support_admin',
            email='support@senti.app',
            password='StrongPassword123!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPPORT,
            is_staff=True,
        )
        self.super_admin = User.objects.create_user(
            username='super_admin',
            email='super@senti.app',
            password='StrongPassword123!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPER_ADMIN,
            is_staff=True,
        )

    def test_regular_user_and_support_rbac_enforced(self):
        # Regular workspace user gets 403 on all admin billing endpoints
        self.client.force_authenticate(user=self.regular_user)
        self.assertEqual(
            self.client.get('/api/v1/admin/billing/plans/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/v1/admin/users/{self.regular_user.id}/credits/grant/',
                {'credits': 500, 'reason': 'Hack'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # SUPPORT admin can read overview/plans/wallet, but cannot mutate plans or credits
        self.client.force_authenticate(user=self.support_admin)
        self.assertEqual(
            self.client.get('/api/v1/admin/billing/plans/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get('/api/v1/admin/billing/overview/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get(f'/api/v1/admin/users/{self.regular_user.id}/wallet/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(
                f'/api/v1/admin/users/{self.regular_user.id}/credits/grant/',
                {'credits': 100, 'reason': 'Support try'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(
                '/api/v1/admin/billing/topup-config/',
                {'rate_per_credit_kobo': 2000},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_super_admin_plan_crud_archive_and_paystack_sync(self):
        self.client.force_authenticate(user=self.super_admin)

        # Create plan below Paystack floor fails validation
        bad = self.client.post('/api/v1/admin/billing/plans/', {
            'name': 'Tiny',
            'slug': 'tiny',
            'price_ngn': '50.00',
            'credits_per_cycle': 5,
            'cycle_days': 30,
        }, format='json')
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        # Create valid custom plan
        res = self.client.post('/api/v1/admin/billing/plans/', {
            'name': 'Agency Scale',
            'slug': 'agency-scale',
            'description': 'Custom agency plan',
            'price_ngn': '250000.00',
            'price_usd': '180.00',
            'currency': 'NGN',
            'credits_per_cycle': 20000,
            'cycle_days': 30,
            'sort_order': 10,
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        plan_id = res.data['id']

        # Sync to Paystack
        with patch(
            'apps.admin_panel.billing_views.PaystackClient.create_plan',
            return_value={'plan_code': 'PLN_agency_scale_123'},
        ):
            sync_res = self.client.post(f'/api/v1/admin/billing/plans/{plan_id}/sync-paystack/')
        self.assertEqual(sync_res.status_code, status.HTTP_200_OK)
        self.assertEqual(sync_res.data['paystack_plan_code'], 'PLN_agency_scale_123')

        # Delete plan with active subscriber archives instead of hard-deleting
        pro = SubscriptionPlan.objects.get(slug='pro')
        from apps.billing.services import wallet
        sub = wallet.get_or_create_subscription(self.regular_user)
        sub.plan = pro
        sub.save(update_fields=['plan'])
        arch_res = self.client.delete(f'/api/v1/admin/billing/plans/{pro.id}/')
        self.assertEqual(arch_res.status_code, status.HTTP_200_OK)
        pro.refresh_from_db()
        self.assertTrue(pro.is_archived)
        self.assertFalse(pro.is_active)

    def test_super_admin_topup_config_floor_and_packs_crud(self):
        self.client.force_authenticate(user=self.super_admin)

        # Updating min_credits below ₦100 Paystack floor is rejected
        bad = self.client.patch('/api/v1/admin/billing/topup-config/', {
            'rate_per_credit_kobo': 1400,
            'min_credits': 5,
        }, format='json')
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        ok = self.client.patch('/api/v1/admin/billing/topup-config/', {
            'rate_per_credit_kobo': 2000,
            'min_credits': 5,
            'max_credits': 50000,
        }, format='json')
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertEqual(ok.data['rate_per_credit_kobo'], 2000)

        pack_res = self.client.post('/api/v1/admin/billing/topup-packs/', {
            'name': 'Starter 5',
            'credits': 5,
            'sort_order': 0,
            'is_active': True,
        }, format='json')
        self.assertEqual(pack_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pack_res.data['price_kobo'], 10000)

    def test_super_admin_wallet_grant_deduct_set_with_audit_logs(self):
        self.client.force_authenticate(user=self.super_admin)

        grant = self.client.post(
            f'/api/v1/admin/users/{self.regular_user.id}/credits/grant/',
            {'credits': 250, 'reason': 'Onboarding bonus'},
            format='json',
        )
        self.assertEqual(grant.status_code, status.HTTP_200_OK)
        self.assertEqual(get_balance(self.regular_user), 250)

        # Cannot deduct more than balance
        over_deduct = self.client.post(
            f'/api/v1/admin/users/{self.regular_user.id}/credits/deduct/',
            {'credits': 300, 'reason': 'Mistake'},
            format='json',
        )
        self.assertEqual(over_deduct.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(get_balance(self.regular_user), 250)

        deduct = self.client.post(
            f'/api/v1/admin/users/{self.regular_user.id}/credits/deduct/',
            {'credits': 50, 'reason': 'Chargeback adjustment'},
            format='json',
        )
        self.assertEqual(deduct.status_code, status.HTTP_200_OK)
        self.assertEqual(get_balance(self.regular_user), 200)

        set_res = self.client.post(
            f'/api/v1/admin/users/{self.regular_user.id}/credits/set/',
            {'credits': 42, 'reason': 'Exact reconciliation'},
            format='json',
        )
        self.assertEqual(set_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_balance(self.regular_user), 42)
        self.assertTrue(
            AdminAuditLog.objects.filter(entity_type='UserWallet', entity_id=self.regular_user.id).count() >= 3
        )

    def test_blocked_domains_and_ip_blacklist_with_self_lockout_guard(self):
        self.client.force_authenticate(user=self.super_admin)

        dom = self.client.post('/api/v1/admin/billing/blocked-domains/', {
            'domain': 'Evil-Temp.ORG.',
            'reason': 'Abuse ring',
        }, format='json')
        self.assertEqual(dom.status_code, status.HTTP_201_CREATED)
        self.assertEqual(dom.data['domain'], 'evil-temp.org')
        self.assertTrue(BlockedEmailDomain.objects.filter(domain='evil-temp.org').exists())

        # Self-ban prevention
        self_ban = self.client.post('/api/v1/admin/billing/ip-blacklist/', {
            'ip_address': '203.0.113.50',
            'reason': 'Self test',
        }, format='json', REMOTE_ADDR='203.0.113.50')
        self.assertEqual(self_ban.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid IP ban with IPv4-mapped IPv6 normalization and Redis sync
        with patch('apps.admin_panel.billing_views._sync_entry_to_redis') as mock_sync:
            ban = self.client.post('/api/v1/admin/billing/ip-blacklist/', {
                'ip_address': '::ffff:198.51.100.77',
                'reason': 'Automated scraper',
                'is_active': True,
            }, format='json', REMOTE_ADDR='203.0.113.50')
        self.assertEqual(ban.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ban.data['ip_address'], '198.51.100.77')
        mock_sync.assert_called_once_with('198.51.100.77', '', is_deleted=False)

    def test_patch_ip_ban_preserves_cidr_and_blocks_broad_cidr_and_self_ban(self):
        self.client.force_authenticate(user=self.super_admin)

        # Broad 0.0.0.0/0 CIDR must be rejected
        broad = self.client.post('/api/v1/admin/billing/ip-blacklist/', {
            'ip_address': '0.0.0.0',
            'cidr_range': '0.0.0.0/0',
            'reason': 'Accidental global ban',
        }, format='json', REMOTE_ADDR='203.0.113.50')
        self.assertEqual(broad.status_code, status.HTTP_400_BAD_REQUEST)

        # Inactive self-ban must also be rejected (prevents inactive->active PATCH bypass)
        self_inactive = self.client.post('/api/v1/admin/billing/ip-blacklist/', {
            'ip_address': '203.0.113.50',
            'is_active': False,
            'reason': 'Bypass attempt',
        }, format='json', REMOTE_ADDR='203.0.113.50')
        self.assertEqual(self_inactive.status_code, status.HTTP_400_BAD_REQUEST)

        # Create a valid CIDR ban, then PATCH is_active=False -> cidr_range MUST remain intact
        with patch('apps.admin_panel.billing_views._sync_entry_to_redis'):
            cidr_res = self.client.post('/api/v1/admin/billing/ip-blacklist/', {
                'ip_address': '198.51.100.0',
                'cidr_range': '198.51.100.0/24',
                'reason': 'Botnet subnet',
                'is_active': True,
            }, format='json', REMOTE_ADDR='203.0.113.50')
        self.assertEqual(cidr_res.status_code, status.HTTP_201_CREATED)
        ban_id = cidr_res.data['id']

        with patch('apps.admin_panel.billing_views._sync_entry_to_redis') as mock_sync:
            patch_res = self.client.patch(
                f'/api/v1/admin/billing/ip-blacklist/{ban_id}/',
                {'is_active': False},
                format='json',
                REMOTE_ADDR='203.0.113.50',
            )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['cidr_range'], '198.51.100.0/24')
        self.assertFalse(patch_res.data['is_active'])
        mock_sync.assert_called_once_with('198.51.100.0', '198.51.100.0/24', is_deleted=True)

    def test_plan_free_trial_immutability_and_incompatible_pack_deactivation(self):
        self.client.force_authenticate(user=self.super_admin)

        # Cannot change Free Trial into a paid plan or create a second Free Trial
        trial = SubscriptionPlan.objects.get(is_free_trial=True)
        bad_patch = self.client.patch(
            f'/api/v1/admin/billing/plans/{trial.id}/',
            {'is_free_trial': False},
            format='json',
        )
        self.assertEqual(bad_patch.status_code, status.HTTP_400_BAD_REQUEST)

        # Lowering rate + raising min_credits deactivates now-incompatible micro-packs
        upd = self.client.patch('/api/v1/admin/billing/topup-config/', {
            'rate_per_credit_kobo': 500,
            'min_credits': 20,
            'max_credits': 50000,
        }, format='json')
        self.assertEqual(upd.status_code, status.HTTP_200_OK)
        self.assertIn('10 Credits', upd.data['deactivated_packs'])
        pack_10 = CreditTopUpPack.objects.get(credits=10)
        self.assertFalse(pack_10.is_active)

    def test_set_credits_preserves_subscription_bucket_and_blocks_super_admin_demote(self):
        from apps.billing.services import wallet
        wallet.add_credits(self.regular_user, 50, CreditLedger.EntryType.FREE_TRIAL, 'Trial')

        self.client.force_authenticate(user=self.super_admin)
        res = self.client.post(
            f'/api/v1/admin/users/{self.regular_user.id}/credits/set/',
            {'credits': 120, 'reason': 'Keep 50 trial + add 70 topup'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        sub = wallet.get_or_create_subscription(self.regular_user)
        self.assertEqual(sub.subscription_credits, 50)
        self.assertEqual(sub.topup_credits, 70)

        # Super Admin cannot be demoted via PATCH /users/{id}/
        demote = self.client.patch(
            f'/api/v1/admin/users/{self.super_admin.id}/',
            {'admin_role': User.AdminRoles.SUPPORT},
            format='json',
        )
        self.assertEqual(demote.status_code, status.HTTP_400_BAD_REQUEST)
