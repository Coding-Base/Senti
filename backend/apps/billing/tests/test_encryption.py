"""
Unit Tests — Fernet Field Encryption
=====================================
"""

from django.test import TestCase, override_settings
from cryptography.fernet import Fernet


# Generate a valid test key
TEST_ENCRYPTION_KEY = Fernet.generate_key().decode()


@override_settings(FIELD_ENCRYPTION_KEY=TEST_ENCRYPTION_KEY)
class EncryptionTests(TestCase):
    """Tests for the Fernet field encryptor."""

    def setUp(self):
        # Force re-initialization with the test key
        from apps.billing.encryption import FieldEncryptor
        self.encryptor = FieldEncryptor()

    def test_encrypt_decrypt_roundtrip(self):
        """Encrypting and decrypting returns the original plaintext."""
        plaintext = 'AUTH_abc123xyz789'
        encrypted = self.encryptor.encrypt(plaintext)
        self.assertIsInstance(encrypted, bytes)
        self.assertNotEqual(encrypted, plaintext.encode())

        decrypted = self.encryptor.decrypt(encrypted)
        self.assertEqual(decrypted, plaintext)

    def test_encrypt_empty_string(self):
        """Empty string returns empty bytes."""
        encrypted = self.encryptor.encrypt('')
        self.assertEqual(encrypted, b'')
        decrypted = self.encryptor.decrypt(b'')
        self.assertEqual(decrypted, '')

    def test_decrypt_invalid_ciphertext_raises(self):
        """Invalid ciphertext raises DecryptionError instead of failing silently."""
        from apps.billing.encryption import DecryptionError
        with self.assertRaises(DecryptionError):
            self.encryptor.decrypt(b'invalid_ciphertext_data')

    def test_key_rotation_multifernet(self):
        """Comma-separated keys allow decrypting ciphertexts encrypted with older keys."""
        from apps.billing.encryption import FieldEncryptor
        old_key = Fernet.generate_key().decode()
        new_key = Fernet.generate_key().decode()

        with override_settings(FIELD_ENCRYPTION_KEY=old_key):
            old_enc = FieldEncryptor()
            token = old_enc.encrypt('AUTH_legacy_token')

        with override_settings(FIELD_ENCRYPTION_KEY=f"{new_key},{old_key}"):
            rotated_enc = FieldEncryptor()
            self.assertEqual(rotated_enc.decrypt(token), 'AUTH_legacy_token')

    def test_decrypt_memoryview(self):
        """Handles BinaryField memoryview correctly."""
        plaintext = 'sk_live_secretkey'
        encrypted = self.encryptor.encrypt(plaintext)
        mv = memoryview(encrypted)
        decrypted = self.encryptor.decrypt(mv)
        self.assertEqual(decrypted, plaintext)

    def test_different_encryptions_produce_different_ciphertext(self):
        """Fernet uses nonce — same plaintext gives different ciphertext each time."""
        plaintext = 'repeated_value'
        enc1 = self.encryptor.encrypt(plaintext)
        enc2 = self.encryptor.encrypt(plaintext)
        self.assertNotEqual(enc1, enc2)
        # But both decrypt to the same value
        self.assertEqual(self.encryptor.decrypt(enc1), plaintext)
        self.assertEqual(self.encryptor.decrypt(enc2), plaintext)

    def test_is_configured(self):
        """Reports configured correctly with valid key."""
        self.assertTrue(self.encryptor.is_configured())


class EncryptionMissingKeyTests(TestCase):
    """Tests for encryption when key is not configured."""

    @override_settings(FIELD_ENCRYPTION_KEY='')
    def test_encrypt_without_key_raises(self):
        from apps.billing.encryption import FieldEncryptor
        encryptor = FieldEncryptor()
        with self.assertRaises(ValueError):
            encryptor.encrypt('test')

    @override_settings(FIELD_ENCRYPTION_KEY='')
    def test_is_configured_false(self):
        from apps.billing.encryption import FieldEncryptor
        encryptor = FieldEncryptor()
        self.assertFalse(encryptor.is_configured())
