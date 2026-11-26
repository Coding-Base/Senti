"""
Unit Tests — Canonical Email Normalization
==========================================
"""

from django.test import TestCase
from apps.billing.services.email_normalize import normalize_email, compute_canonical_hash


class NormalizeEmailTests(TestCase):
    """Tests for canonical email normalization."""

    def test_basic_lowercase(self):
        self.assertEqual(normalize_email('User@Example.COM'), 'user@example.com')

    def test_strip_plus_alias(self):
        self.assertEqual(normalize_email('user+work@example.com'), 'user@example.com')

    def test_strip_plus_alias_complex(self):
        self.assertEqual(normalize_email('user+tag+extra@example.com'), 'user@example.com')

    def test_gmail_strip_dots(self):
        self.assertEqual(normalize_email('u.s.e.r@gmail.com'), 'user@gmail.com')

    def test_gmail_strip_dots_and_alias(self):
        self.assertEqual(normalize_email('u.s.e.r+work@gmail.com'), 'user@gmail.com')

    def test_googlemail_treated_as_gmail(self):
        self.assertEqual(normalize_email('u.s.e.r+tag@googlemail.com'), 'user@googlemail.com')

    def test_non_gmail_preserves_dots(self):
        self.assertEqual(normalize_email('u.s.e.r@outlook.com'), 'u.s.e.r@outlook.com')

    def test_non_gmail_strips_alias_only(self):
        self.assertEqual(normalize_email('user+tag@outlook.com'), 'user@outlook.com')

    def test_empty_string(self):
        self.assertEqual(normalize_email(''), '')

    def test_no_at_sign(self):
        self.assertEqual(normalize_email('invalidemail'), 'invalidemail')

    def test_whitespace_stripped(self):
        self.assertEqual(normalize_email('  user@example.com  '), 'user@example.com')


class CanonicalHashTests(TestCase):
    """Tests for canonical email hash computation."""

    def test_same_hash_for_aliases(self):
        """Different aliases of the same Gmail address produce the same hash."""
        hash1 = compute_canonical_hash('user+work@gmail.com')
        hash2 = compute_canonical_hash('u.s.e.r+personal@gmail.com')
        hash3 = compute_canonical_hash('USER@gmail.com')
        self.assertEqual(hash1, hash2)
        self.assertEqual(hash2, hash3)

    def test_different_hash_for_different_users(self):
        """Different users produce different hashes."""
        hash1 = compute_canonical_hash('alice@gmail.com')
        hash2 = compute_canonical_hash('bob@gmail.com')
        self.assertNotEqual(hash1, hash2)

    def test_hash_is_64_char_hex(self):
        """Hash is a 64-character hex string (SHA-256)."""
        h = compute_canonical_hash('test@example.com')
        self.assertEqual(len(h), 64)
        # Verify it's valid hex
        int(h, 16)

    def test_hash_deterministic(self):
        """Same input always produces the same hash."""
        h1 = compute_canonical_hash('user@example.com')
        h2 = compute_canonical_hash('user@example.com')
        self.assertEqual(h1, h2)
