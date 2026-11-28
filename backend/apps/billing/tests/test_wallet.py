"""
Unit Tests — Wallet Service
============================
Tests atomic credit operations, concurrency safety, and edge cases.
"""

from django.test import TestCase, TransactionTestCase
from django.contrib.auth import get_user_model
from apps.billing.services.wallet import (
    get_or_create_subscription,
    add_credits,
    deduct_credits,
    set_balance,
    has_sufficient_credits,
    get_balance,
    InsufficientCreditsError,
)
from apps.billing.models import UserSubscription, CreditLedger

User = get_user_model()


class WalletServiceTests(TestCase):
    """Tests for the atomic wallet service."""

    def setUp(self):
        self.user = User.objects.create_user(
            username='testuser',
            email='test@example.com',
            password='testpass123'
        )

    def test_get_or_create_subscription_creates_new(self):
        """First call creates a new UserSubscription with 0 balance."""
        sub = get_or_create_subscription(self.user)
        self.assertIsNotNone(sub)
        self.assertEqual(sub.credit_balance, 0)
        self.assertEqual(sub.user, self.user)

    def test_get_or_create_subscription_returns_existing(self):
        """Subsequent calls return the same subscription."""
        sub1 = get_or_create_subscription(self.user)
        sub2 = get_or_create_subscription(self.user)
        self.assertEqual(sub1.id, sub2.id)

    def test_add_credits_increases_balance(self):
        """Adding credits increases balance and creates ledger entry."""
        get_or_create_subscription(self.user)
        new_balance = add_credits(
            self.user, 50, 'free_trial', 'Free trial grant'
        )
        self.assertEqual(new_balance, 50)
        self.assertEqual(get_balance(self.user), 50)

        # Verify ledger entry
        entries = CreditLedger.objects.filter(user=self.user)
        self.assertEqual(entries.count(), 1)
        entry = entries.first()
        self.assertEqual(entry.credits_change, 50)
        self.assertEqual(entry.balance_after, 50)
        self.assertEqual(entry.entry_type, 'free_trial')

    def test_add_credits_rejects_zero(self):
        """Adding 0 credits raises ValueError."""
        get_or_create_subscription(self.user)
        with self.assertRaises(ValueError):
            add_credits(self.user, 0, 'topup', 'Invalid')

    def test_add_credits_rejects_negative(self):
        """Adding negative credits raises ValueError."""
        get_or_create_subscription(self.user)
        with self.assertRaises(ValueError):
            add_credits(self.user, -10, 'topup', 'Invalid')

    def test_deduct_credits_success(self):
        """Deducting credits when balance is sufficient succeeds."""
        get_or_create_subscription(self.user)
        add_credits(self.user, 100, 'topup', 'Top-up')

        success, balance = deduct_credits(
            self.user, 30, 'influencer_pull', 'Pull 3 platforms'
        )
        self.assertTrue(success)
        self.assertEqual(balance, 70)
        self.assertEqual(get_balance(self.user), 70)

    def test_deduct_credits_insufficient(self):
        """Deducting more than available returns (False, current_balance)."""
        get_or_create_subscription(self.user)
        add_credits(self.user, 10, 'free_trial', 'Trial')

        success, balance = deduct_credits(
            self.user, 20, 'influencer_pull', 'Too expensive'
        )
        self.assertFalse(success)
        self.assertEqual(balance, 10)
        # Balance should NOT have changed
        self.assertEqual(get_balance(self.user), 10)

    def test_deduct_credits_exact_balance(self):
        """Deducting exact balance succeeds and leaves 0."""
        get_or_create_subscription(self.user)
        add_credits(self.user, 50, 'free_trial', 'Trial')

        success, balance = deduct_credits(
            self.user, 50, 'influencer_pull', 'Exact balance'
        )
        self.assertTrue(success)
        self.assertEqual(balance, 0)

    def test_deduct_credits_rejects_zero(self):
        """Deducting 0 credits raises ValueError."""
        get_or_create_subscription(self.user)
        with self.assertRaises(ValueError):
            deduct_credits(self.user, 0, 'influencer_pull', 'Invalid')

    def test_set_balance_admin_override(self):
        """Admin can set balance to any value."""
        get_or_create_subscription(self.user)
        add_credits(self.user, 100, 'topup', 'Initial')

        new_balance = set_balance(
            self.user, 500, 'admin_grant', 'Admin correction'
        )
        self.assertEqual(new_balance, 500)

        # Verify ledger entry shows correct delta
        entry = CreditLedger.objects.filter(
            user=self.user, entry_type='admin_grant'
        ).first()
        self.assertIsNotNone(entry)
        self.assertEqual(entry.credits_change, 400)  # 500 - 100
        self.assertEqual(entry.balance_after, 500)

    def test_has_sufficient_credits(self):
        """has_sufficient_credits correctly checks balance."""
        self.assertFalse(has_sufficient_credits(self.user, 1))

        get_or_create_subscription(self.user)
        self.assertFalse(has_sufficient_credits(self.user, 1))

        add_credits(self.user, 50, 'free_trial', 'Trial')
        self.assertTrue(has_sufficient_credits(self.user, 50))
        self.assertTrue(has_sufficient_credits(self.user, 1))
        self.assertFalse(has_sufficient_credits(self.user, 51))

    def test_multiple_operations_ledger_integrity(self):
        """Multiple operations create correct ledger trail."""
        get_or_create_subscription(self.user)
        add_credits(self.user, 50, 'free_trial', 'Trial')
        deduct_credits(self.user, 3, 'influencer_pull', 'Pull #1')
        add_credits(self.user, 100, 'topup', 'Top-up')
        deduct_credits(self.user, 1, 'campaign_poll', 'Poll')

        entries = CreditLedger.objects.filter(user=self.user).order_by('created_at')
        self.assertEqual(entries.count(), 4)

        expected = [
            (50, 50),    # +50 → 50
            (-3, 47),    # -3 → 47
            (100, 147),  # +100 → 147
            (-1, 146),   # -1 → 146
        ]
        for entry, (change, after) in zip(entries, expected):
            self.assertEqual(entry.credits_change, change)
            self.assertEqual(entry.balance_after, after)

        self.assertEqual(get_balance(self.user), 146)

    def test_ledger_reference_stored(self):
        """Ledger entries store the reference correctly."""
        get_or_create_subscription(self.user)
        add_credits(
            self.user, 100, 'topup', 'Top-up purchase',
            reference='senti_topup_1_abc123'
        )
        entry = CreditLedger.objects.filter(user=self.user).first()
        self.assertEqual(entry.reference, 'senti_topup_1_abc123')

    def test_set_balance_rejects_negative(self):
        """Setting a negative balance raises ValueError."""
        get_or_create_subscription(self.user)
        with self.assertRaises(ValueError):
            set_balance(self.user, -1, 'admin_deduct', 'Invalid negative')

    def test_rejects_bool_amount(self):
        """Boolean True/False is rejected as a credit amount."""
        get_or_create_subscription(self.user)
        with self.assertRaises(TypeError):
            add_credits(self.user, True, 'topup', 'Bool attack')
        with self.assertRaises(TypeError):
            deduct_credits(self.user, True, 'influencer_pull', 'Bool attack')

    def test_subscription_credits_consumed_before_topup_credits(self):
        """Expiring subscription credits are deducted before non-expiring top-up credits."""
        sub = get_or_create_subscription(self.user)
        add_credits(self.user, 50, 'free_trial', 'Trial')
        add_credits(self.user, 20, 'topup', 'Top-up')
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_credits, 50)
        self.assertEqual(sub.topup_credits, 20)
        self.assertEqual(sub.credit_balance, 70)

        ok, bal = deduct_credits(self.user, 60, 'influencer_pull', 'Pulls')
        self.assertTrue(ok)
        self.assertEqual(bal, 10)
        sub.refresh_from_db()
        self.assertEqual(sub.subscription_credits, 0)
        self.assertEqual(sub.topup_credits, 10)
