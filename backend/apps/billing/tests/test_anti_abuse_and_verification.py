"""
Phase 2 Security & Anti-Abuse Tests
===================================
Tests disposable email blocking, MX checks, trusted IP extraction,
IPBlacklistMiddleware (single IP, CIDR, expiry), rate limiting,
signed single-use email verification, and alias-based free-trial prevention.
"""

from datetime import timedelta
from unittest.mock import patch

from django.core.management import call_command
from django.contrib.auth import get_user_model
from django.test import RequestFactory, TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.billing.middleware.ip_blacklist import IPBlacklistMiddleware
from apps.billing.models import BlockedEmailDomain, IPBlacklist, UserSubscription
from apps.billing.services.anti_abuse import get_client_ip, validate_email_domain
from apps.billing.services.verification import generate_verification_token
from apps.billing.signals import _sync_entry_to_redis

User = get_user_model()


@override_settings(EMAIL_MX_CHECK_ENABLED=False)
class DisposableEmailAndRegistrationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()

    def test_blocks_builtin_disposable_domain(self):
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 4, 0)):
            res = self.client.post('/api/v1/auth/register/', {
                'email': 'throwaway@mailinator.com',
                'password': 'StrongPassword123!',
                'workspace_name': 'Spam WS',
                'workspace_type': 'BRAND',
            }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_blocks_admin_blocked_domain(self):
        BlockedEmailDomain.objects.create(domain='bad-actor.xyz', reason='Abuse')
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 4, 0)):
            res = self.client.post('/api/v1/auth/register/', {
                'email': 'user@bad-actor.xyz',
                'password': 'StrongPassword123!',
                'workspace_name': 'Blocked WS',
                'workspace_type': 'BRAND',
            }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(EMAIL_MX_CHECK_ENABLED=True)
    def test_mx_check_rejects_domain_without_mx(self):
        from django.core.exceptions import ValidationError
        with patch('apps.billing.services.anti_abuse._domain_has_mx', return_value=False):
            with self.assertRaises(ValidationError):
                validate_email_domain('user@no-mx-record-domain.invalid')

    def test_registration_rate_limit_returns_429(self):
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(False, 0, 120)):
            res = self.client.post('/api/v1/auth/register/', {
                'email': 'valid@gmail.com',
                'password': 'StrongPassword123!',
                'workspace_name': 'Test WS',
                'workspace_type': 'BRAND',
            }, format='json')
        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(res['Retry-After'], '120')

    def test_register_starts_unverified_with_zero_credits(self):
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 4, 0)), \
             patch('apps.billing.services.verification.send_verification_email', return_value=True):
            res = self.client.post('/api/v1/auth/register/', {
                'email': 'Creator+promo@Gmail.com',
                'password': 'StrongPassword123!',
                'workspace_name': 'Creator WS',
                'workspace_type': 'AGENCY',
            }, format='json', REMOTE_ADDR='203.0.113.10')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email='creator+promo@gmail.com')
        self.assertFalse(user.is_email_verified)
        self.assertEqual(user.signup_ip, '203.0.113.10')
        self.assertEqual(user.subscription.credit_balance, 0)
        self.assertFalse(user.subscription.free_trial_claimed)


@override_settings(EMAIL_MX_CHECK_ENABLED=False)
class EmailVerificationAndAliasDefenseTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()

    def _register_user(self, email):
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 4, 0)), \
             patch('apps.billing.services.verification.send_verification_email', return_value=True):
            res = self.client.post('/api/v1/auth/register/', {
                'email': email,
                'password': 'StrongPassword123!',
                'workspace_name': 'WS',
                'workspace_type': 'BRAND',
            }, format='json')
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        return User.objects.get(email=email.lower())

    def test_verification_grants_50_credits_once_and_rejects_replay(self):
        user = self._register_user('alice@gmail.com')
        token = generate_verification_token(user)

        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 19, 0)):
            res1 = self.client.post('/api/v1/auth/verify-email/', {'token': token}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertTrue(res1.data['verified'])
        self.assertTrue(res1.data['trial_granted'])

        user.refresh_from_db()
        self.assertTrue(user.is_email_verified)
        self.assertEqual(user.subscription.credit_balance, 50)
        self.assertEqual(user.subscription.subscription_credits, 50)
        self.assertTrue(user.subscription.free_trial_claimed)

        # Replay of same single-use token must fail
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 18, 0)):
            res2 = self.client.post('/api/v1/auth/verify-email/', {'token': token}, format='json')
        self.assertEqual(res2.status_code, status.HTTP_400_BAD_REQUEST)

    def test_gmail_alias_blocked_from_second_free_trial(self):
        user1 = self._register_user('founder+first@gmail.com')
        tok1 = generate_verification_token(user1)
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 19, 0)):
            res1 = self.client.post('/api/v1/auth/verify-email/', {'token': tok1}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertTrue(res1.data['trial_granted'])
        self.assertEqual(UserSubscription.objects.get(user=user1).credit_balance, 50)

        # Second account using dot + plus alias of same Gmail identity
        user2 = self._register_user('f.o.u.n.d.e.r+second@gmail.com')
        tok2 = generate_verification_token(user2)
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 19, 0)):
            res2 = self.client.post('/api/v1/auth/verify-email/', {'token': tok2}, format='json')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        self.assertTrue(res2.data['verified'])
        self.assertFalse(res2.data['trial_granted'])
        self.assertEqual(UserSubscription.objects.get(user=user2).credit_balance, 0)

    def test_expired_token_rejected(self):
        user = self._register_user('expired@gmail.com')
        token = generate_verification_token(user)
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 19, 0)), \
             patch('django.core.signing.TimestampSigner.unsign') as mock_unsign:
            from django.core.signing import SignatureExpired
            mock_unsign.side_effect = SignatureExpired('expired')
            res = self.client.post('/api/v1/auth/verify-email/', {'token': token}, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class TrustedIPAndBlacklistMiddlewareTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()

    @override_settings(TRUSTED_PROXY_DEPTH=1, TRUST_CLOUDFLARE_HEADERS=False)
    def test_xff_spoofing_protection_reads_from_right(self):
        # Attacker spoofs leftmost 1.2.3.4; real proxy appended 198.51.100.77
        req = self.factory.get('/', HTTP_X_FORWARDED_FOR='1.2.3.4, 198.51.100.77', REMOTE_ADDR='10.0.0.1')
        self.assertEqual(get_client_ip(req), '198.51.100.77')

    @override_settings(TRUSTED_PROXY_DEPTH=1, TRUST_CLOUDFLARE_HEADERS=True)
    def test_cloudflare_header_used_when_enabled(self):
        req = self.factory.get('/', HTTP_CF_CONNECTING_IP='203.0.113.55', HTTP_X_FORWARDED_FOR='1.2.3.4')
        self.assertEqual(get_client_ip(req), '203.0.113.55')

    def test_ip_blacklist_middleware_blocks_single_ip_and_cidr(self):
        entry = IPBlacklist.objects.create(ip_address='198.51.100.99', reason='Abuse', is_active=True)
        _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=False)

        cidr_entry = IPBlacklist.objects.create(
            ip_address='192.0.2.0', cidr_range='192.0.2.0/24', reason='Botnet', is_active=True
        )
        _sync_entry_to_redis(cidr_entry.ip_address, cidr_entry.cidr_range, is_deleted=False)

        middleware = IPBlacklistMiddleware(lambda r: None)
        try:
            self.assertTrue(middleware._is_ip_blocked('198.51.100.99'))
            self.assertTrue(middleware._is_ip_blocked('192.0.2.42'))
            self.assertFalse(middleware._is_ip_blocked('203.0.113.1'))
        finally:
            _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=True)
            _sync_entry_to_redis(cidr_entry.ip_address, cidr_entry.cidr_range, is_deleted=True)

    def test_expired_ban_not_blocked(self):
        entry = IPBlacklist.objects.create(
            ip_address='198.51.100.88',
            reason='Temp ban',
            is_active=True,
            expires_at=timezone.now() - timedelta(minutes=5),
        )
        _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=False)
        middleware = IPBlacklistMiddleware(lambda r: None)
        self.assertFalse(middleware._is_ip_blocked('198.51.100.88'))

    def test_ipv4_mapped_ipv6_normalized_and_blocked(self):
        entry = IPBlacklist.objects.create(ip_address='198.51.100.55', reason='Mapped IPv6', is_active=True)
        _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=False)
        try:
            req = self.factory.get('/api/v1/billing/plans/', REMOTE_ADDR='::ffff:198.51.100.55')
            self.assertEqual(get_client_ip(req), '198.51.100.55')
            middleware = IPBlacklistMiddleware(lambda r: None)
            resp = middleware(req)
            self.assertEqual(resp.status_code, 403)
        finally:
            _sync_entry_to_redis(entry.ip_address, entry.cidr_range, is_deleted=True)


@override_settings(EMAIL_MX_CHECK_ENABLED=False)
class HardeningEdgeCaseTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_plans')

    def setUp(self):
        self.client = APIClient()

    def test_blocks_subdomain_and_trailing_dot_disposable_domains(self):
        from django.core.exceptions import ValidationError
        with self.assertRaises(ValidationError):
            validate_email_domain('user@sub.mailinator.com')
        with self.assertRaises(ValidationError):
            validate_email_domain('user@mailinator.com.')

        BlockedEmailDomain.objects.create(domain='blocked-parent.org', reason='Abuse')
        with self.assertRaises(ValidationError):
            validate_email_domain('user@deep.sub.blocked-parent.org.')

    def test_verify_email_disallows_get_method(self):
        res = self.client.get('/api/v1/auth/verify-email/?token=abc')
        self.assertEqual(res.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_user_me_patch_cannot_change_email(self):
        user = User.objects.create_user(
            username='me_user',
            email='real@example.com',
            password='StrongPassword123!',
            is_email_verified=True,
        )
        self.client.force_authenticate(user=user)
        res = self.client.patch('/api/v1/auth/me/', {'email': 'evil@mailinator.com', 'first_name': 'Updated'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.email, 'real@example.com')
        self.assertEqual(user.first_name, 'Updated')

    def test_resend_verification_flow_and_rate_limit(self):
        user = User.objects.create_user(
            username='resend_user',
            email='resend@example.com',
            password='StrongPassword123!',
            is_email_verified=False,
        )
        self.client.force_authenticate(user=user)
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(True, 2, 0)), \
             patch('apps.billing.services.verification.send_verification_email', return_value=True):
            res = self.client.post('/api/v1/auth/resend-verification/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(False, 0, 90)):
            res_rl = self.client.post('/api/v1/auth/resend-verification/')
        self.assertEqual(res_rl.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_login_endpoint_rate_limited(self):
        with patch('apps.billing.services.anti_abuse.check_rate_limit', return_value=(False, 0, 45)):
            res = self.client.post('/api/v1/auth/token/', {'email': 'a@b.com', 'password': 'x'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
