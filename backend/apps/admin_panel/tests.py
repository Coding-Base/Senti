from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from apps.admin_panel.models import AdminAuditLog, SystemConfig, AdminNotification, PlatformPollingDefaults

User = get_user_model()


@override_settings(
    SUPER_ADMIN_ACCESS_KEY='test-super-admin-key',
    DEVELOPER_ACCESS_KEY='test-developer-key',
    SUPPORT_ACCESS_KEY='test-support-key',
)
class AdminPanelSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_registration_with_invalid_key_fails(self):
        payload = {
            'email': 'hacker@example.com',
            'password': 'StrongPassword123!',
            'access_key': 'wrong-key-attempt'
        }
        response = self.client.post('/api/v1/admin/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('access_key', response.data)
        self.assertFalse(User.objects.filter(email='hacker@example.com').exists())

    def test_registration_with_developer_key_creates_developer_role(self):
        payload = {
            'email': 'developer@sentimentri.com',
            'password': 'StrongPassword123!',
            'access_key': 'test-developer-key'
        }
        response = self.client.post('/api/v1/admin/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['admin_role'], 'DEVELOPER')
        self.assertTrue(response.data['user']['is_platform_admin'])

        user = User.objects.get(email='developer@sentimentri.com')
        self.assertEqual(user.admin_role, User.AdminRoles.DEVELOPER)
        self.assertTrue(user.is_platform_admin)

    def test_registration_with_support_key_creates_support_role(self):
        payload = {
            'email': 'support@sentimentri.com',
            'password': 'StrongPassword123!',
            'access_key': 'test-support-key'
        }
        response = self.client.post('/api/v1/admin/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['admin_role'], 'SUPPORT')

        user = User.objects.get(email='support@sentimentri.com')
        self.assertEqual(user.admin_role, User.AdminRoles.SUPPORT)

    def test_registration_with_super_admin_key_creates_super_admin_role(self):
        payload = {
            'email': 'superadmin@sentimentri.com',
            'password': 'StrongPassword123!',
            'access_key': 'test-super-admin-key'
        }
        response = self.client.post('/api/v1/admin/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['admin_role'], 'SUPER_ADMIN')

        user = User.objects.get(email='superadmin@sentimentri.com')
        self.assertEqual(user.admin_role, User.AdminRoles.SUPER_ADMIN)
        self.assertTrue(user.is_platform_admin)

    def test_admin_login_rejects_non_platform_admin(self):
        # Create regular user
        regular_user = User.objects.create_user(
            username='regularuser',
            email='regular@sentimentri.com',
            password='UserPass123!',
            is_platform_admin=False
        )

        response = self.client.post('/api/v1/admin/auth/login/', {
            'email': 'regular@sentimentri.com',
            'password': 'UserPass123!'
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('non_field_errors', response.data)

    def test_role_based_permissions(self):
        # Create a support admin
        support_user = User.objects.create_user(
            username='support_user',
            email='sup@sentimentri.com',
            password='Pass123456!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPPORT
        )

        # Create a developer admin
        dev_user = User.objects.create_user(
            username='dev_user',
            email='dev@sentimentri.com',
            password='Pass123456!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.DEVELOPER
        )

        # Create super admin
        super_admin = User.objects.create_user(
            username='super_user',
            email='super@sentimentri.com',
            password='Pass123456!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPER_ADMIN
        )

        # 1. Support user cannot access system health
        self.client.force_authenticate(user=support_user)
        res = self.client.get('/api/v1/admin/system/health/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Developer CAN access system health
        self.client.force_authenticate(user=dev_user)
        res = self.client.get('/api/v1/admin/system/health/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # 3. Developer CANNOT create system configs
        res = self.client.post('/api/v1/admin/configs/', {
            'key': 'NEW_VAR',
            'value': '123',
            'value_type': 'int'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Super admin CAN create system configs
        self.client.force_authenticate(user=super_admin)
        res = self.client.post('/api/v1/admin/configs/', {
            'key': 'NEW_VAR',
            'value': '123',
            'value_type': 'int'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(SystemConfig.objects.filter(key='NEW_VAR').exists())

    def test_dashboard_overview_endpoint(self):
        super_admin = User.objects.create_user(
            username='admin_overview',
            email='admin_overview@sentimentri.com',
            password='Pass123456!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPER_ADMIN
        )
        self.client.force_authenticate(user=super_admin)
        response = self.client.get('/api/v1/admin/dashboard/overview/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('kpis', response.data)
        self.assertIn('total_users', response.data['kpis'])
        self.assertIn('scraper_trend_7d', response.data)


class PlatformPollingDefaultsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.support_user = User.objects.create_user(
            username='sup_poll',
            email='sup_poll@sentimentri.com',
            password='StrongPassword123!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPPORT,
        )
        self.dev_user = User.objects.create_user(
            username='dev_poll',
            email='dev_poll@sentimentri.com',
            password='StrongPassword123!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.DEVELOPER,
        )
        self.super_admin = User.objects.create_user(
            username='sa_poll',
            email='sa_poll@sentimentri.com',
            password='StrongPassword123!',
            is_platform_admin=True,
            admin_role=User.AdminRoles.SUPER_ADMIN,
        )

    def test_singleton_enforced(self):
        d1 = PlatformPollingDefaults.get()
        self.assertEqual(d1.pk, 1)
        self.assertEqual(d1.active_campaign_poll_interval_hours, 2)
        d1.delete()  # no-op
        self.assertEqual(PlatformPollingDefaults.objects.count(), 1)
        d2 = PlatformPollingDefaults(pk=2, active_campaign_poll_interval_hours=4)
        d2.save()
        self.assertEqual(PlatformPollingDefaults.objects.count(), 1)
        self.assertEqual(PlatformPollingDefaults.get().active_campaign_poll_interval_hours, 4)

    def test_rbac_on_polling_defaults_endpoint(self):
        # Support cannot GET or PATCH
        self.client.force_authenticate(user=self.support_user)
        res = self.client.get('/api/v1/admin/system/polling-defaults/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Developer can GET, cannot PATCH
        self.client.force_authenticate(user=self.dev_user)
        res = self.client.get('/api/v1/admin/system/polling-defaults/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['active_campaign_poll_interval_hours'], 2)

        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'active_campaign_poll_interval_hours': 4},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin can PATCH
        self.client.force_authenticate(user=self.super_admin)
        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'active_campaign_poll_interval_hours': 4, 't1_interval_hours': 4},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['active_campaign_poll_interval_hours'], 4)
        self.assertEqual(res.data['t1_interval_hours'], 4)
        log = AdminAuditLog.objects.filter(entity_type='PlatformPollingDefaults').first()
        self.assertIsNotNone(log)
        self.assertEqual(log.action, AdminAuditLog.Actions.CONFIG_CHANGE)
        self.assertEqual(log.entity_id, 1)
        self.assertEqual(log.admin_user, self.super_admin)
        self.assertEqual(log.metadata['active_campaign_poll_interval_hours'], 4)
        self.assertEqual(log.metadata['t1_interval_hours'], 4)

    def test_validation_rejects_inverted_tiers_or_zero(self):
        self.client.force_authenticate(user=self.super_admin)
        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'active_campaign_poll_interval_hours': 0},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'active_campaign_poll_interval_hours': 9000},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'t1_max_age_hours': 100, 't2_max_age_hours': 50},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'t2_max_age_hours': 168, 't3_max_age_hours': 168},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'t1_interval_hours': 10, 't2_interval_hours': 6},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_polling_scheduler_uses_platform_defaults_and_preserves_paused_error(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.accounts.models import Workspace, Brand
        from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
        from apps.influencers.models import Influencer

        ws = Workspace.objects.create(name='Poll WS', owner=self.super_admin)
        brand = Brand.objects.create(workspace=ws, name='Poll Brand')
        inf = Influencer.objects.create(workspace=ws, display_name='Creator')
        campaign = Campaign.objects.create(
            workspace=ws, name='Active Camp', brand=brand, status=Campaign.Statuses.ACTIVE
        )
        ci = CampaignInfluencer.objects.create(campaign=campaign, influencer=inf)
        post = TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/polltest123',
            status=TrackedPost.Statuses.MONITORING,
        )
        paused_post = TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/paused123',
            status=TrackedPost.Statuses.PAUSED,
            next_poll_at=None,
        )
        error_post = TrackedPost.objects.create(
            campaign_inf=ci,
            platform=TrackedPost.Platforms.INSTAGRAM,
            post_url='https://instagram.com/p/error123',
            status=TrackedPost.Statuses.ERROR,
            consecutive_fetch_failures=5,
            next_poll_at=None,
        )

        self.client.force_authenticate(user=self.super_admin)
        before = timezone.now()
        # Only change active_campaign_poll_interval_hours (leave t1_interval_hours=2)
        res = self.client.patch(
            '/api/v1/admin/system/polling-defaults/',
            {'active_campaign_poll_interval_hours': 4},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        post.refresh_from_db()
        self.assertIsNotNone(post.next_poll_at)
        expected_min = before + timedelta(hours=4) - timedelta(seconds=10)
        expected_max = timezone.now() + timedelta(hours=4) + timedelta(seconds=10)
        self.assertGreaterEqual(post.next_poll_at, expected_min)
        self.assertLessEqual(post.next_poll_at, expected_max)

        paused_post.refresh_from_db()
        self.assertEqual(paused_post.status, TrackedPost.Statuses.PAUSED)
        self.assertIsNone(paused_post.next_poll_at)

        error_post.refresh_from_db()
        self.assertEqual(error_post.status, TrackedPost.Statuses.ERROR)
        self.assertIsNone(error_post.next_poll_at)
