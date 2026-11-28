"""
Paystack API Client & Webhook Signature Verification
=====================================================
Security invariants:
  - PAYSTACK_SECRET_KEY is read strictly from server settings; never logged.
  - Webhook signatures are verified against RAW request bytes BEFORE JSON parsing.
  - Supports both Paystack-Signature (t=<ts>,v1=<hex> with 300s replay window)
    and legacy x-paystack-signature (HMAC-SHA512 of raw_body), using hmac.compare_digest.
"""

import hashlib
import hmac
import logging
import time
from typing import Any, Dict, Optional
from urllib.parse import quote

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

PAYSTACK_BASE_URL = 'https://api.paystack.co'
WEBHOOK_REPLAY_TOLERANCE_SECONDS = 300


class PaystackError(Exception):
    """Raised when a Paystack API call fails or is misconfigured."""


class PaystackClient:
    """Thin, hardened HTTP client for Paystack REST API."""

    def __init__(self, secret_key: Optional[str] = None, timeout: float = 15.0):
        self.secret_key = secret_key if secret_key is not None else getattr(settings, 'PAYSTACK_SECRET_KEY', '')
        self.timeout = timeout
        self.session = requests.Session()

    def _headers(self) -> Dict[str, str]:
        if not self.secret_key:
            raise PaystackError("PAYSTACK_SECRET_KEY is not configured on the server.")
        return {
            'Authorization': f'Bearer {self.secret_key}',
            'Content-Type': 'application/json',
        }

    def _request(self, method: str, path: str, json_data: Optional[dict] = None) -> Dict[str, Any]:
        url = f"{PAYSTACK_BASE_URL}{path}"
        try:
            resp = self.session.request(
                method=method,
                url=url,
                json=json_data,
                headers=self._headers(),
                timeout=self.timeout,
            )
            payload = resp.json()
        except requests.RequestException as exc:
            logger.error("Paystack network error on %s %s: %s", method, path, exc)
            raise PaystackError("Payment gateway communication error.") from exc
        except ValueError as exc:
            logger.error("Paystack invalid JSON on %s %s (HTTP %s)", method, path, resp.status_code)
            raise PaystackError("Invalid response from payment gateway.") from exc

        if resp.status_code >= 400 or not payload.get('status'):
            msg = payload.get('message') or f"Paystack error (HTTP {resp.status_code})"
            logger.warning("Paystack API rejected %s %s: %s", method, path, msg)
            raise PaystackError(msg)

        return payload.get('data') or {}

    def initialize_transaction(
        self,
        email: str,
        amount_kobo: int,
        reference: str,
        currency: str = 'NGN',
        callback_url: str = '',
        plan_code: str = '',
        metadata: Optional[dict] = None,
    ) -> Dict[str, Any]:
        body: Dict[str, Any] = {
            'email': email,
            'amount': int(amount_kobo),
            'reference': reference,
            'currency': currency.upper(),
        }
        if callback_url:
            body['callback_url'] = callback_url
        if plan_code:
            body['plan'] = plan_code
        if metadata:
            body['metadata'] = metadata
        return self._request('POST', '/transaction/initialize', body)

    def verify_transaction(self, reference: str) -> Dict[str, Any]:
        if not reference:
            raise PaystackError("Transaction reference is required.")
        return self._request('GET', f"/transaction/verify/{quote(reference, safe='')}")

    def create_plan(
        self,
        name: str,
        amount_kobo: int,
        interval: str = 'monthly',
        currency: str = 'NGN',
    ) -> Dict[str, Any]:
        return self._request('POST', '/plan', {
            'name': name,
            'amount': int(amount_kobo),
            'interval': interval,
            'currency': currency.upper(),
        })

    def fetch_subscription(self, subscription_code: str) -> Dict[str, Any]:
        if not subscription_code:
            raise PaystackError("Subscription code is required.")
        return self._request('GET', f"/subscription/{quote(subscription_code, safe='')}")

    def list_subscriptions_for_customer(self, customer_code: str = '') -> Any:
        path = '/subscription'
        if customer_code:
            path += f"?customer={quote(str(customer_code), safe='')}"
        return self._request('GET', path)

    def disable_subscription(self, subscription_code: str, email_token: str) -> Dict[str, Any]:
        return self._request('POST', '/subscription/disable', {
            'code': subscription_code,
            'token': email_token,
        })


def _get_webhook_secret() -> str:
    return (
        getattr(settings, 'PAYSTACK_WEBHOOK_SECRET', '')
        or getattr(settings, 'PAYSTACK_SECRET_KEY', '')
    )


def verify_webhook_signature(raw_body: bytes, headers: Dict[str, str], now_ts: Optional[float] = None) -> bool:
    """
    Verify Paystack webhook signature against raw request bytes.
    1. If `Paystack-Signature` (`t=<unix_ts>,v1=<hex>`) is present:
       - Reject if timestamp is missing, non-integer, or older/newer than 300s.
       - Verify HMAC-SHA512(f"{t}.{raw_body}", secret) using hmac.compare_digest.
    2. Else if `x-paystack-signature` is present:
       - Verify HMAC-SHA512(raw_body, secret) using hmac.compare_digest.
    """
    secret = _get_webhook_secret()
    if not secret or raw_body is None:
        return False

    secret_bytes = secret.encode('utf-8')
    lower_headers = {k.lower(): v for k, v in headers.items()}

    # 1. Timestamped Paystack-Signature header (t=...,v1=...)
    sig_header = lower_headers.get('paystack-signature')
    if sig_header:
        parts = {}
        for item in sig_header.split(','):
            if '=' in item:
                k, v = item.split('=', 1)
                parts[k.strip()] = v.strip()

        ts_str = parts.get('t', '')
        v1_hex = parts.get('v1', '').lower()
        if not ts_str or not v1_hex:
            return False
        try:
            ts_val = int(ts_str)
        except ValueError:
            return False

        current_ts = time.time() if now_ts is None else now_ts
        if abs(current_ts - ts_val) > WEBHOOK_REPLAY_TOLERANCE_SECONDS:
            logger.warning("Rejected stale/future Paystack webhook timestamp: t=%s", ts_str)
            return False

        signed_payload = f"{ts_str}.".encode('utf-8') + raw_body
        expected_v1 = hmac.new(secret_bytes, signed_payload, hashlib.sha512).hexdigest().lower()
        return hmac.compare_digest(expected_v1, v1_hex)

    # 2. Legacy x-paystack-signature header
    legacy_sig = lower_headers.get('x-paystack-signature')
    if legacy_sig:
        expected = hmac.new(secret_bytes, raw_body, hashlib.sha512).hexdigest().lower()
        return hmac.compare_digest(expected, legacy_sig.strip().lower())

    return False
