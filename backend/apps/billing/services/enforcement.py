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


CREDITS_PER_PROFILE_PLATFORM = 3
CREDITS_PER_POST_METRICS_POLL = 1
CREDITS_PER_POST_COMMENTS_POLL = 1


def count_platforms(*handles, minimum: int = 1) -> int:
    """Count non-empty social platform handles/URLs."""
    count = sum(1 for h in handles if h and str(h).strip())
    return max(minimum, count)


def calculate_profile_pull_credits(*handles, minimum_platforms: int = 1) -> int:
    """
    Calculate total credits required to pull a creator profile across active platforms.
    Each platform costs CREDITS_PER_PROFILE_PLATFORM (3) credits (profile + posts + organic comments).
    """
    return count_platforms(*handles, minimum=minimum_platforms) * CREDITS_PER_PROFILE_PLATFORM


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


def should_use_personal_credits(request) -> bool:
    """Return True only when the authenticated caller explicitly opted in to use personal credits."""
    if request is None:
        return False
    header_val = ''
    if hasattr(request, 'headers'):
        header_val = str(request.headers.get('X-Use-Personal-Credits', '')).strip().lower()
    if header_val in ('1', 'true', 'yes'):
        return True
    data = getattr(request, 'data', None)
    if isinstance(data, dict) and data.get('use_personal_credits') is True:
        return True
    return False


def _is_eligible_acting_user(acting_user, workspace, owner) -> bool:
    """Return True if `acting_user` is an authenticated workspace member distinct from `owner`."""
    if acting_user is None or not getattr(acting_user, 'is_authenticated', False):
        return False
    if owner is not None and getattr(acting_user, 'id', None) == getattr(owner, 'id', None):
        return False
    return user_can_access_workspace(acting_user, workspace)


def require_workspace_credits(
    workspace,
    required: int,
    action: str,
    acting_user=None,
    use_personal_credits: bool = False,
) -> Response | None:
    """
    Fail-closed credit pre-check for API endpoints whose underlying action does not
    immediately deduct (e.g., campaign creation, link capture, AI insight triggers).
    Always checks `workspace.owner` first. Only uses `acting_user`'s personal wallet
    when `use_personal_credits=True` is explicitly opted in; otherwise returns HTTP 402
    with `can_use_personal_credits` metadata so the UI can ask for consent.
    """
    owner = get_workspace_billing_owner(workspace)
    if owner is not None and wallet.has_sufficient_credits(owner, required):
        return None

    can_fallback = _is_eligible_acting_user(acting_user, workspace, owner)
    personal_avail = wallet.get_balance(acting_user) if can_fallback else 0
    if use_personal_credits and can_fallback and wallet.has_sufficient_credits(acting_user, required):
        return None

    owner_avail = wallet.get_balance(owner) if owner is not None else 0
    if can_fallback and personal_avail >= required:
        ws_name = getattr(workspace, 'name', 'this workspace')
        return Response(
            {
                'code': 'INSUFFICIENT_CREDITS',
                'detail': (
                    f'"{ws_name}" has {owner_avail} credits remaining. '
                    f'You have {personal_avail} personal credits — do you want to continue using your own credits?'
                ),
                'required_credits': required,
                'available_credits': owner_avail,
                'action': action,
                'can_use_personal_credits': True,
                'personal_credits_available': personal_avail,
                'workspace_name': ws_name,
            },
            status=402,
        )

    return build_insufficient_credits_response(required=required, available=owner_avail, action=action)


def check_and_deduct_for_workspace(
    workspace,
    required_credits: int,
    entry_type: str,
    description: str,
    reference: str = '',
    metadata: dict = None,
    acting_user=None,
    use_personal_credits: bool = False,
) -> tuple[bool, int]:
    """
    Atomically check and deduct `required_credits` from `workspace.owner`.
    Only falls back to `acting_user` when `use_personal_credits=True` is explicitly
    opted in and `acting_user` is a verified member of `workspace`.
    Returns (True, new_balance) on success, or (False, available_balance) on lockout.
    """
    owner = get_workspace_billing_owner(workspace)
    can_fallback = use_personal_credits and _is_eligible_acting_user(acting_user, workspace, owner)
    if owner is None and not can_fallback:
        return False, 0
    if required_credits <= 0:
        target = owner if owner is not None else acting_user
        return True, wallet.get_balance(target)

    if owner is not None:
        ok, balance = wallet.deduct_credits(
            user=owner,
            amount=required_credits,
            entry_type=entry_type,
            description=description,
            reference=reference,
            metadata=metadata,
        )
        if ok:
            return True, balance
        if not can_fallback:
            return False, balance

    return wallet.deduct_credits(
        user=acting_user,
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
    acting_user=None,
    use_personal_credits: bool = False,
) -> tuple[bool, int, dict | None]:
    """
    Like `check_and_deduct_for_workspace`, but also returns a `receipt` dict
    (`{'payer': user, 'amount': int, 'sub_used': int, 'topup_used': int}`)
    so failed operations refund the exact payer and original credit bucket.
    """
    owner = get_workspace_billing_owner(workspace)
    can_fallback = use_personal_credits and _is_eligible_acting_user(acting_user, workspace, owner)
    if owner is None and not can_fallback:
        return False, 0, None
    if required_credits <= 0:
        target = owner if owner is not None else acting_user
        return True, wallet.get_balance(target), None

    if owner is not None:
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
        if not can_fallback:
            return False, balance, None

    ok, balance, from_sub, from_topup = wallet.deduct_credits_tracked(
        user=acting_user,
        amount=required_credits,
        entry_type=entry_type,
        description=description,
        reference=reference,
        metadata=metadata,
    )
    if ok:
        return True, balance, {
            'payer': acting_user,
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


def has_enterprise_plan(request=None, workspace_id=None, workspace=None) -> bool:
    """
    Return True if the resolved billing owner's active, non-expired subscription is an Enterprise plan.
    Super admins also have access.
    """
    from django.utils import timezone

    user = getattr(request, 'user', None) if request is not None else None
    if user and (
        getattr(user, 'is_superuser', False)
        or (getattr(user, 'is_platform_admin', False) and getattr(user, 'admin_role', None) == 'SUPER_ADMIN')
    ):
        return True

    billing_user = None
    if workspace is not None and getattr(workspace, 'owner', None) is not None:
        billing_user = workspace.owner
    elif request is not None:
        billing_user, _ = resolve_workspace_billing_context(request, workspace_id=workspace_id)

    if billing_user is None:
        return False

    from apps.billing.models import UserSubscription
    sub = (
        UserSubscription.objects.select_related('plan')
        .filter(user=billing_user, subscription_status='active')
        .order_by('-updated_at')
        .first()
    )
    if not sub or not sub.plan:
        return False
    if sub.current_period_end and sub.current_period_end < timezone.now():
        return False
    slug = (sub.plan.slug or '').lower()
    name = (sub.plan.name or '').lower()
    return 'enterprise' in slug or 'enterprise' in name
