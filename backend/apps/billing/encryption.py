"""
Fernet Field Encryption
=======================
Encrypts/decrypts sensitive billing fields (Paystack authorization codes, etc.) at rest.
Supports comma-separated keys in FIELD_ENCRYPTION_KEY for zero-downtime key rotation via MultiFernet.

Usage:
    from apps.billing.encryption import field_encryptor
    encrypted = field_encryptor.encrypt('sk_live_xxx')
    plaintext = field_encryptor.decrypt(encrypted)

Security:
    - FIELD_ENCRYPTION_KEY must contain one or more valid Fernet keys (comma-separated, newest first).
    - Generate with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    - Store ONLY in environment variables; never commit to source control.
"""

import logging
from django.conf import settings
from cryptography.fernet import Fernet, MultiFernet, InvalidToken

logger = logging.getLogger(__name__)


class DecryptionError(Exception):
    """Raised when encrypted billing data cannot be decrypted (invalid key or tampered token)."""


class FieldEncryptor:
    """
    Fernet/MultiFernet encryptor for database field-level encryption.
    Lazily initializes from FIELD_ENCRYPTION_KEY (re-initializes if setting changes in tests).
    """

    def __init__(self):
        self._fernet = None
        self._cached_key_spec = None

    def _get_fernet(self) -> MultiFernet:
        raw_spec = getattr(settings, 'FIELD_ENCRYPTION_KEY', '') or ''
        if self._fernet is not None and self._cached_key_spec == raw_spec:
            return self._fernet

        keys = [k.strip() for k in raw_spec.split(',') if k.strip()] if isinstance(raw_spec, str) else [raw_spec]
        if not keys:
            raise ValueError(
                "FIELD_ENCRYPTION_KEY is not configured. "
                "Generate one with: python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\""
            )
        try:
            fernets = [Fernet(k.encode() if isinstance(k, str) else k) for k in keys]
            self._fernet = MultiFernet(fernets)
            self._cached_key_spec = raw_spec
        except Exception as e:
            raise ValueError(f"Invalid FIELD_ENCRYPTION_KEY: {e}") from e
        return self._fernet

    def encrypt(self, plaintext: str) -> bytes:
        """
        Encrypt a plaintext string to Fernet ciphertext bytes.
        Returns empty bytes for empty plaintext.
        """
        if not plaintext:
            return b''
        return self._get_fernet().encrypt(plaintext.encode('utf-8'))

    def decrypt(self, ciphertext: bytes) -> str:
        """
        Decrypt Fernet ciphertext bytes back to a plaintext string.
        Returns empty string ONLY if ciphertext is empty.
        Raises DecryptionError on invalid token / corrupted data, or ValueError if unconfigured.
        """
        if not ciphertext:
            return ''
        fernet = self._get_fernet()
        if isinstance(ciphertext, memoryview):
            ciphertext = bytes(ciphertext)
        try:
            return fernet.decrypt(ciphertext).decode('utf-8')
        except InvalidToken as e:
            logger.error("Failed to decrypt field — invalid token or corrupted data.")
            raise DecryptionError("Failed to decrypt field: invalid token or key mismatch.") from e

    def is_configured(self) -> bool:
        """Check whether encryption is properly configured."""
        try:
            self._get_fernet()
            return True
        except ValueError:
            return False


# Module-level singleton
field_encryptor = FieldEncryptor()
