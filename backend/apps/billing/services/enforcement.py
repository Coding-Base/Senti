"""
Credit Enforcement Service
==========================
Enforces credit checks, atomic deductions, and zero-credit hard lockouts
across SociaVault profile pulls, campaign creation, and scheduled post polling.
"""

import uuid
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from apps.billing.services import wallet


class InsufficientCreditsAPIException(APIException):
    """DRF exception returning HTTP 402 Payment Required with structured Paywall payload."""
    status_code = 402
    default_code = 'INSUFFICIENT_CREDITS'

    def __init__(self, required: int, available: int, action: str):
        detail = {
            'code': 'INSUFFICIENT_CREDITS',
            'detail': (
                f"Insufficient credits to {action}. "
                f"Required: {required}, Available: {available}."
            ),
            'required_credits': required,
            'available_credits': available,
            'action': action,
        }
        super().__init__(detail=detail, code='INSUFFICIENT_CREDITS')


def make_ledger_ref(prefix: str, entity_id=None) -> str:
    """Return a unique audit reference string for credit ledger entries."""
    suffix = uuid.uuid4().hex[:8]
    if entity_id is not None:
        return f"{prefix}_{entity_id}_{suffix}"
    return f"{prefix}_{suffix}"


def user_can_access_workspace(user, workspace) -> bool:
    """
    Verify user is authorized to perform admin/billing actions on `workspace`.
    Defends against cross-workspace IDOR when permissions short-circuit on user.role.
    """
    if not user or not getattr(user, 'is_authenticated', False) or workspace is None:
        return False
    if (
        getattr(user, 'is_superuser', False)
        or (getattr(user, 'is_platform_admin', False) and getattr(user, 'admin_role', None) == 'SUPER_ADMIN')
    ):
        return True
    if workspace.owner_id == user.id:
        return True
    from apps.accounts.models import WorkspaceMembership
    return WorkspaceMembership.objects.filter(
        workspace=workspace,
        user=user,
        role=WorkspaceMembership.Roles.ADMIN,
    ).exists()


def count_platforms(*handles, minimum: int = 1) -> int:
    """Count non-empty social platform handles/URLs (1 credit per platform)."""
    count = sum(1 for h in handles if h and str(h).strip())
    return max(minimum, count)


def build_insufficient_credits_response(required: int, available: int, action: str) -> Response:
    """
    Return a standardized HTTP 402 Payment Required payload that triggers the
    frontend Paywall Modal.
    """
    return Response(
        {
            'code': 'INSUFFICIENT_CREDITS',
            'detail': (
                f"Insufficient credits to {action}. "
                f"Required: {required}, Available: {available}."
            ),
            'required_credits': required,
            'available_credits': available,
            'action': action,
        },
        status=402,
    )


def get_workspace_billing_owner(workspace):
    """Return the User whose wallet funds the given workspace."""
    return getattr(workspace, 'owner', None) if workspace is not None else None


def resolve_workspace_billing_context(request, workspace_id=None):
    """
    Resolve (billing_user, workspace) for a request.
    When an active workspace is specified (via param or X-Workspace-ID header) and the
    authenticated user owns or belongs to it, returns (workspace.owner, workspace) so
    all workspace members consume the workspace owner's plan and credits.
    Otherwise returns (request.user, None).
    """
    from apps.accounts.models import Workspace

    user = getattr(request, 'user', None)
    if not user or not getattr(user, 'is_authenticated', False):
        return None, None

    ws_id = workspace_id
    if ws_id is None or str(ws_id).strip() == '':
        ws_id = request.query_params.get('workspace_id') if hasattr(request, 'query_params') else None
    if ws_id is None or str(ws_id).strip() == '':
        ws_id = request.headers.get('X-Workspace-ID') if hasattr(request, 'headers') else None

    if ws_id is None or str(ws_id).strip() == '':
        return user, None

    try:
        ws_id_int = int(ws_id)
    except (TypeError, ValueError):
        return user, None

    workspace = Workspace.objects.select_related('owner').filter(id=ws_id_int).first()
    if workspace is None:
        return user, None

    is_admin = bool(
        getattr(user, 'is_superuser', False)
        or (getattr(user, 'is_platform_admin', False) and getattr(user, 'admin_role', None) == 'SUPER_ADMIN')
    )
    has_membership = (
        is_admin
        or workspace.owner_id == user.id
        or workspace.memberships.filter(user=user).exists()
    )
    if not has_membership:
        return user, None

    return (workspace.owner or user), workspace


def require_workspace_credits(workspace, required: int, action: str) -> Response | None:
    """
    Fail-closed credit pre-check for API endpoints whose underlying action does not
    immediately deduct (e.g., campaign creation, link capture, AI insight triggers).
    Returns HTTP 402 Response when credits are insufficient or owner is missing, else None.
    """
    owner = get_workspace_billing_owner(workspace)
    if owner is None:
        return build_insufficient_credits_response(required=required, available=0, action=action)
    if not wallet.has_sufficient_credits(owner, required):
        return build_insufficient_credits_response(
            required=required,
            available=wallet.get_balance(owner),
            action=action,
        )
    return None


def check_and_deduct_for_workspace(
    workspace,
    required_credits: int,
    entry_type: str,
    description: str,
    reference: str = '',
    metadata: dict = None,
) -> tuple[bool, int]:
    """
    Atomically check and deduct `required_credits` from `workspace.owner`.
    Returns (True, new_balance) on success, or (False, available_balance) on lockout.
    """
    owner = get_workspace_billing_owner(workspace)
    if owner is None:
        return False, 0
    if required_credits <= 0:
        return True, wallet.get_balance(owner)
    return wallet.deduct_credits(
        user=owner,
        amount=required_credits,
        entry_type=entry_type,
        description=description,
        reference=reference,
        metadata=metadata,
    )


def deduct_for_workspace_tracked(
    workspace,
    required_credits: int,
    entry_type: str,
    description: str,
    reference: str = '',
    metadata: dict = None,
) -> tuple[bool, int, dict | None]:
    """
    Like `check_and_deduct_for_workspace`, but also returns a `receipt` dict
    so failed operations refund the exact payer and original credit bucket.
    """
    owner = get_workspace_billing_owner(workspace)
    if owner is None:
        return False, 0, None
    if required_credits <= 0:
        return True, wallet.get_balance(owner), None

    ok, balance, from_sub, from_topup = wallet.deduct_credits_tracked(
        user=owner,
        amount=required_credits,
        entry_type=entry_type,
        description=description,
        reference=reference,
        metadata=metadata,
    )
    if ok:
        return True, balance, {
            'payer': owner,
            'amount': required_credits,
            'sub_used': from_sub,
            'topup_used': from_topup,
        }
    return False, balance, None


def refund_workspace_deduction(
    receipt: dict | None,
    description: str,
    reference: str = '',
    metadata: dict = None,
) -> None:
    """Refund a tracked workspace deduction back to the exact payer and credit bucket."""
    if not receipt or not receipt.get('payer') or not receipt.get('amount'):
        return
    wallet.refund_to_bucket(
        user=receipt['payer'],
        amount=receipt['amount'],
        restore_sub_credits=receipt.get('sub_used', 0),
        description=description,
        reference=reference,
        metadata=metadata,
    )


def pause_post_for_insufficient_credits(post) -> None:
    """Pause a TrackedPost and clear next_poll_at when workspace credits reach 0."""
    from apps.campaigns.models import TrackedPost
    post.status = TrackedPost.Statuses.PAUSED
    post.next_poll_at = None
    post.last_fetch_error = 'Paused: insufficient credits. Top up or renew plan to resume.'
    post.save(update_fields=['status', 'next_poll_at', 'last_fetch_error'])
