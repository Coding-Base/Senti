"""
Modular Email Service
=====================
Development: uses Django's console backend — emails print to stdout.
             No configuration needed. Set in settings.py:
             EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

Production (Mailjet):
    1. Set EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    2. Set MAILJET_API_KEY and MAILJET_SECRET_KEY in .env
    3. Settings maps those to EMAIL_HOST_USER / EMAIL_HOST_PASSWORD automatically.

All invitation emails go through the helpers here, so swapping providers
never requires touching invitation business logic.
"""

import logging
from email.utils import parseaddr
import requests
from django.core.mail import send_mail
from django.template.loader import render_to_string
from django.conf import settings

logger = logging.getLogger(__name__)

def _get_email_settings():
    return {
        "frontend_url": getattr(settings, "FRONTEND_URL", "http://localhost:3000").rstrip("/"),
        "default_from": getattr(settings, "DEFAULT_FROM_EMAIL", "Sentimentri <noreply@sentimentri.com>"),
        "mailjet_api_key": getattr(settings, "MAILJET_API_KEY", ""),
        "mailjet_secret_key": getattr(settings, "MAILJET_SECRET_KEY", ""),
        "mailjet_sender_email": getattr(settings, "MAILJET_SENDER_EMAIL", ""),
        "mailjet_sender_name": getattr(settings, "MAILJET_SENDER_NAME", "Senti"),
        "mailgun_api_key": getattr(settings, "MAILGUN_API_KEY", ""),
        "mailgun_domain": getattr(settings, "MAILGUN_DOMAIN", ""),
        "mailgun_base_url": getattr(settings, "MAILGUN_BASE_URL", "https://api.mailgun.net").rstrip("/"),
    }


def _send_via_mailjet_api(subject, html_body, txt_body, recipient_email, cfg=None):
    """
    Sends email via Mailjet's HTTPS v3.1 Send API (port 443, works on platforms that block SMTP).
    """
    cfg = cfg or _get_email_settings()
    parsed_name, parsed_email = parseaddr(cfg["default_from"])
    sender_email = cfg["mailjet_sender_email"] or parsed_email
    sender_name = cfg["mailjet_sender_name"] or parsed_name or "Senti"
    if not sender_email:
        logger.error("Mailjet API skipped: no sender email configured.")
        return False

    try:
        response = requests.post(
            "https://api.mailjet.com/v3.1/send",
            auth=(cfg["mailjet_api_key"], cfg["mailjet_secret_key"]),
            json={
                "Messages": [
                    {
                        "From": {"Email": sender_email, "Name": sender_name},
                        "To": [{"Email": recipient_email}],
                        "Subject": subject,
                        "TextPart": txt_body,
                        "HTMLPart": html_body,
                    }
                ]
            },
            timeout=10,
        )
        if 200 <= response.status_code < 300:
            logger.info("Mailjet API sent email '%s' to %s", subject, recipient_email)
            return True
        logger.error("Mailjet API returned HTTP %s for '%s' to %s: %s", response.status_code, subject, recipient_email, response.text)
        return False
    except Exception as exc:
        logger.error("Error communicating with Mailjet API for '%s' to %s: %s", subject, recipient_email, exc)
        return False


def _send_via_mailgun(subject, html_body, txt_body, recipient_email, cfg=None):
    """
    Sends email directly via Mailgun's Messages REST API.
    """
    cfg = cfg or _get_email_settings()
    endpoint = f"{cfg['mailgun_base_url']}/v3/{cfg['mailgun_domain']}/messages"
    try:
        response = requests.post(
            endpoint,
            auth=("api", cfg["mailgun_api_key"]),
            data={
                "from": cfg["default_from"],
                "to": [recipient_email],
                "subject": subject,
                "text": txt_body,
                "html": html_body,
            },
            timeout=10,
        )
        if response.status_code == 200:
            logger.info("Mailgun successfully sent email '%s' to %s (id: %s)", subject, recipient_email, response.json().get("id"))
            return True
        else:
            logger.error("Mailgun returned HTTP %s for '%s' to %s: %s", response.status_code, subject, recipient_email, response.text)
            return False
    except Exception as exc:
        logger.error("Error communicating with Mailgun API for '%s' to %s: %s", subject, recipient_email, exc)
        return False


def _send(subject, html_template, txt_template, context, recipient_email):
    """
    Internal dispatch: renders both HTML and plaintext templates.
    If Mailgun credentials are configured, sends via Mailgun REST API.
    Otherwise falls back to Django's standard send_mail (Mailjet SMTP or console backend).
    """
    try:
        cfg = _get_email_settings()
        html_body = render_to_string(html_template, context)
        txt_body = render_to_string(txt_template, context)

        if cfg["mailgun_api_key"] and cfg["mailgun_domain"]:
            success = _send_via_mailgun(subject, html_body, txt_body, recipient_email, cfg=cfg)
            if success:
                return True
            logger.warning("Mailgun send failed; falling back...")

        if cfg["mailjet_api_key"] and cfg["mailjet_secret_key"]:
            success = _send_via_mailjet_api(subject, html_body, txt_body, recipient_email, cfg=cfg)
            if success:
                return True
            logger.warning("Mailjet API send failed; falling back to Django send_mail...")

        send_mail(
            subject=subject,
            message=txt_body,
            from_email=cfg["default_from"],
            recipient_list=[recipient_email],
            html_message=html_body,
            fail_silently=False,
        )
        logger.info("Email '%s' sent via Django email backend to %s", subject, recipient_email)
        return True
    except Exception as exc:
        logger.error("Failed to send email '%s' to %s: %s", subject, recipient_email, exc)
        return False


# ─── Workspace Invitations ───────────────────────────────────────────────────

def send_workspace_invitation(invitation):
    """
    Sends a workspace join invitation email.
    invitation: WorkspaceInvitation instance
    """
    frontend_url = _get_email_settings()["frontend_url"]
    accept_url = f"{frontend_url}/invite/accept?token={invitation.token}"
    logger.info(
        "[SENTRIMETRI WORKSPACE INVITATION] recipient=%s workspace=%s role=%s",
        invitation.email,
        invitation.workspace.name,
        invitation.role,
    )
    context = {
        "inviter_name": invitation.invited_by.get_full_name() or invitation.invited_by.email,
        "workspace_name": invitation.workspace.name,
        "role": invitation.role.title(),
        "accept_url": accept_url,
        "expires_in_hours": 72,
        "frontend_url": frontend_url,
    }
    return _send(
        subject=f"You've been invited to join {invitation.workspace.name} on Sentimentri",
        html_template="emails/workspace_invitation.html",
        txt_template="emails/workspace_invitation.txt",
        context=context,
        recipient_email=invitation.email,
    )


# ─── Admin Invitations ───────────────────────────────────────────────────────

def send_admin_invitation(invitation):
    """
    Sends a Sentimentri platform admin invitation email.
    invitation: AdminInvitation instance
    """
    frontend_url = _get_email_settings()["frontend_url"]
    accept_url = f"{frontend_url}/admin/invite/accept?token={invitation.token}"
    role_display = {
        "SUPER_ADMIN": "Super Admin",
        "DEVELOPER": "Developer",
        "SUPPORT": "Support",
    }.get(invitation.admin_role, invitation.admin_role.title())

    logger.info(
        "[SENTRIMETRI ADMIN INVITATION] recipient=%s role=%s",
        invitation.email,
        role_display,
    )

    context = {
        "inviter_name": invitation.invited_by.get_full_name() or invitation.invited_by.email,
        "role": role_display,
        "accept_url": accept_url,
        "expires_in_hours": 72,
        "frontend_url": frontend_url,
    }
    return _send(
        subject=f"You've been invited as {role_display} on Sentimentri Platform",
        html_template="emails/admin_invitation.html",
        txt_template="emails/admin_invitation.txt",
        context=context,
        recipient_email=invitation.email,
    )


# ─── Password Reset ──────────────────────────────────────────────────────────

def send_password_reset_email(user, raw_token: str) -> bool:
    """
    Sends a password reset email via the configured Mailjet / email backend.
    """
    frontend_url = _get_email_settings()["frontend_url"]
    reset_url = f"{frontend_url}/reset-password?token={raw_token}"
    logger.info("[SENTRIMETRI PASSWORD RESET] recipient=%s", user.email)
    context = {
        "user": user,
        "reset_url": reset_url,
        "expires_minutes": 60,
        "frontend_url": frontend_url,
    }
    return _send(
        subject="Reset your Senti password",
        html_template="emails/password_reset.html",
        txt_template="emails/password_reset.txt",
        context=context,
        recipient_email=user.email,
    )


def send_password_changed_notification(user) -> bool:
    """
    Sends a security notification email confirming that the user's password was changed.
    """
    frontend_url = _get_email_settings()["frontend_url"]
    logger.info("[SENTRIMETRI PASSWORD CHANGED] recipient=%s", user.email)
    context = {
        "user": user,
        "login_url": f"{frontend_url}/login",
        "frontend_url": frontend_url,
    }
    return _send(
        subject="Your Senti password was changed",
        html_template="emails/password_changed.html",
        txt_template="emails/password_changed.txt",
        context=context,
        recipient_email=user.email,
    )
