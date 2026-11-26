"""
Canonical Email Normalization
=============================
Computes a canonical form of an email address to detect alias-based abuse
(e.g., user+alias@gmail.com, u.s.e.r@gmail.com all map to the same identity).

Used to prevent users from claiming multiple free trials via email aliasing.
"""

import hashlib
import unicodedata

# Gmail and Google-hosted domains that ignore dots and support +alias
_GMAIL_DOMAINS = frozenset({
    'gmail.com',
    'googlemail.com',
})

# Invisible / zero-width characters commonly abused to bypass string matching
_INVISIBLE_CHARS = frozenset({
    '\u200b', '\u200c', '\u200d', '\u2060', '\ufeff', '\u00ad',
})


def _strip_invisible(value: str) -> str:
    return ''.join(ch for ch in value if ch not in _INVISIBLE_CHARS and unicodedata.category(ch) != 'Cc')


def normalize_email(email: str) -> str:
    """
    Normalize an email address to a canonical form:
    1. Apply Unicode NFKC normalization and strip invisible/control chars.
    2. Lowercase everything.
    3. Normalize internationalized domain (IDNA/punycode).
    4. Strip any `+alias` tag from the local part.
    5. For Gmail/Googlemail: also strip all dots from the local part.
    """
    if not email:
        return ''

    cleaned = _strip_invisible(unicodedata.normalize('NFKC', email)).strip().lower()
    if '@' not in cleaned:
        return cleaned

    local_part, domain = cleaned.rsplit('@', 1)

    try:
        domain = domain.encode('idna').decode('ascii').lower()
    except UnicodeError:
        pass

    # Strip +alias tag (everything after and including +)
    if '+' in local_part:
        local_part = local_part.split('+', 1)[0]

    # For Gmail: also strip dots from local part
    if domain in _GMAIL_DOMAINS:
        local_part = local_part.replace('.', '')

    return f"{local_part}@{domain}"


def compute_canonical_hash(email: str) -> str:
    """
    Compute a SHA-256 hash of the canonical email.
    Returns empty string if email is empty or lacks '@'.
    """
    canonical = normalize_email(email)
    if not canonical or '@' not in canonical:
        return ''
    return hashlib.sha256(canonical.encode('utf-8')).hexdigest()
