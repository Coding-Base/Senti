import logging
import uuid
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import generics, viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model

from apps.accounts.models import (
    Workspace,
    Brand,
    WorkspaceMembership,
    AICreditUsage,
    WorkspaceInvitation,
)
from apps.accounts.permissions import IsWorkspaceAdmin, IsWorkspaceOwner
from apps.accounts.serializers import (
    UserSerializer,
    RegisterSerializer,
    WorkspaceSerializer,
    BrandSerializer,
    AICreditUsageSerializer,
    WorkspaceMemberSerializer,
    WorkspaceInvitationSerializer,
    SendWorkspaceInvitationSerializer,
    AcceptWorkspaceInvitationSerializer,
)
from apps.core.services.email import send_workspace_invitation

User = get_user_model()
logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    """
    Standard user registration:
    Creates a User account, their initial default Workspace, and ADMIN membership.
    Rate-limited per IP to prevent automated trial-farming signups.
    """
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(f'rl:register:{ip}', limit=5, window_seconds=3600)
        if not allowed:
            return Response(
                {'detail': 'Too many registration attempts from this IP. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )
        return super().create(request, *args, **kwargs)


class VerifyEmailView(generics.GenericAPIView):
    """
    POST /auth/verify-email/
    Verifies the signed single-use 24h email token and grants 50 Free Trial credits.
    Rate-limited per IP; GET is intentionally disallowed to prevent link-scanner consumption.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip
        from apps.billing.services.verification import verify_email_token, VerificationTokenError

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(f'rl:verify_email:{ip}', limit=20, window_seconds=3600)
        if not allowed:
            return Response(
                {'detail': 'Too many verification attempts. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        token = request.data.get('token')
        try:
            user, trial_granted, message = verify_email_token(token)
        except VerificationTokenError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        from apps.billing.services import wallet
        return Response({
            'verified': True,
            'email': user.email,
            'trial_granted': trial_granted,
            'credit_balance': wallet.get_balance(user),
            'detail': message,
        }, status=status.HTTP_200_OK)


class ResendVerificationView(generics.GenericAPIView):
    """
    POST /auth/resend-verification/
    Re-issues a fresh verification email for an unverified authenticated user (rate-limited).
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip
        from apps.billing.services.verification import (
            generate_verification_token,
            send_verification_email,
        )

        user = request.user
        if user.is_email_verified:
            return Response({'detail': 'Email is already verified.'}, status=status.HTTP_400_BAD_REQUEST)

        ip = get_client_ip(request) or 'unknown'
        ip_allowed, _ip_rem, ip_retry_after = check_rate_limit(
            f'rl:resend_verify_ip:{ip}', limit=10, window_seconds=3600
        )
        if not ip_allowed:
            return Response(
                {'detail': 'Too many verification email requests from this network. Please wait before trying again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(ip_retry_after)},
            )

        allowed, _rem, retry_after = check_rate_limit(f'rl:resend_verify:{user.id}', limit=3, window_seconds=3600)
        if not allowed:
            return Response(
                {'detail': 'Too many verification email requests. Please wait before trying again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        raw_token = generate_verification_token(user)
        sent = send_verification_email(user, raw_token)
        if not sent:
            return Response(
                {'detail': 'Failed to send verification email. Please try again later.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({'detail': 'Verification email sent.'}, status=status.HTTP_200_OK)


from rest_framework_simplejwt.views import TokenObtainPairView


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """
    Rate-limited wrapper around SimpleJWT TokenObtainPairView (15 attempts / minute / IP)
    that also blocks platform administrator accounts from signing into the user portal.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(f'rl:login:{ip}', limit=15, window_seconds=60)
        if not allowed:
            return Response(
                {'detail': 'Too many login attempts. Please wait a moment and try again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )
        response = super().post(request, *args, **kwargs)
        if response.status_code == status.HTTP_200_OK:
            email = (request.data.get('email') or '').strip().lower()
            if email and User.objects.filter(email__iexact=email, is_platform_admin=True).exists():
                return Response(
                    {'detail': 'Administrator accounts cannot sign in to the standard user portal. Please use the admin login.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        return response


class UserMeView(generics.RetrieveUpdateAPIView):
    """
    Returns current authenticated user profile and allows updating user details (username, email, first_name, last_name).
    """
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    """
    Allows authenticated users to change their account password.
    """
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, *args, **kwargs):
        user = request.user
        current_password = request.data.get('current_password')
        new_password = request.data.get('new_password')

        if not current_password or not new_password:
            return Response(
                {'error': 'Both current and new password are required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user.check_password(current_password):
            return Response(
                {'error': 'Current password does not match.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            return Response(
                {'error': exc.messages[0] if exc.messages else 'Password does not meet complexity requirements.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.save()
        from apps.accounts.password_reset import blacklist_user_tokens
        blacklist_user_tokens(user)
        return Response({'message': 'Password updated successfully.'}, status=status.HTTP_200_OK)


class ForgotPasswordView(generics.GenericAPIView):
    """
    POST /auth/forgot-password/
    Initiates a password reset flow by sending a single-use, 1-hour signed link
    via Mailjet / configured email backend. Always returns 200 OK to prevent
    account enumeration.
    """
    permission_classes = (permissions.AllowAny,)

    _GENERIC_RESPONSE = {
        'detail': "If an account with that email exists, we've sent a password reset link."
    }

    def post(self, request, *args, **kwargs):
        import hashlib
        from django.core.validators import validate_email
        from django.core.exceptions import ValidationError as DjangoValidationError
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip
        from apps.accounts.password_reset import generate_password_reset_token
        from apps.core.services.email import send_password_reset_email

        ip = get_client_ip(request) or 'unknown'
        ip_allowed, _rem, retry_after = check_rate_limit(
            f'rl:forgot_pw_ip:{ip}', limit=10, window_seconds=3600
        )
        if not ip_allowed:
            return Response(
                {'detail': 'Too many password reset requests. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        raw_email = request.data.get('email')
        if not raw_email or not isinstance(raw_email, str):
            return Response(
                {'detail': 'Please enter a valid email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = raw_email.strip().lower()
        try:
            validate_email(email)
        except DjangoValidationError:
            return Response(
                {'detail': 'Please enter a valid email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email_hash = hashlib.sha256(email.encode('utf-8')).hexdigest()
        email_allowed, _e_rem, _e_retry = check_rate_limit(
            f'rl:forgot_pw_email:{email_hash}', limit=3, window_seconds=3600
        )
        if not email_allowed:
            # Return generic 200 OK to avoid leaking account existence via per-email throttling.
            return Response(self._GENERIC_RESPONSE, status=status.HTTP_200_OK)

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None:
            raw_token = generate_password_reset_token(user)
            send_password_reset_email(user, raw_token)

        return Response(self._GENERIC_RESPONSE, status=status.HTTP_200_OK)


class ResetPasswordView(generics.GenericAPIView):
    """
    POST /auth/reset-password/
    Verifies the signed single-use 1h reset token, updates the password,
    revokes all existing JWT sessions, and sends a confirmation notification.
    GET is intentionally disallowed to prevent link-scanner token consumption.
    """
    permission_classes = (permissions.AllowAny,)

    def post(self, request, *args, **kwargs):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip
        from apps.accounts.password_reset import (
            PasswordResetTokenError,
            PasswordResetValidationError,
            reset_password_with_token,
        )
        from apps.core.services.email import send_password_changed_notification

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(
            f'rl:reset_pw_ip:{ip}', limit=15, window_seconds=3600
        )
        if not allowed:
            return Response(
                {'detail': 'Too many password reset attempts. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        token = request.data.get('token')
        new_password = request.data.get('new_password')

        try:
            user = reset_password_with_token(token, new_password)
        except (PasswordResetTokenError, PasswordResetValidationError) as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        send_password_changed_notification(user)
        return Response(
            {'detail': 'Your password has been reset successfully. Please sign in with your new password.'},
            status=status.HTTP_200_OK,
        )


class WorkspaceViewSet(viewsets.ModelViewSet):
    """
    Workspaces management:
    - Lists all workspaces the user owns OR has been invited to (as ADMIN or VIEWER).
    - Allows creating additional workspaces (like Paystack).
    - Exposes member management & invitations.
    """
    serializer_class = WorkspaceSerializer
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Workspace.objects.none()

        # Platform superusers / internal operators with superadmin access can view all
        if user.is_superuser or (getattr(user, 'is_platform_admin', False) and getattr(user, 'admin_role', None) == 'SUPER_ADMIN'):
            return Workspace.objects.all()

        # Users only see workspaces they own or belong to as members
        qs = Workspace.objects.filter(
            Q(owner=user) | Q(memberships__user=user)
        ).distinct()

        # Fallback: if user somehow has no workspace, provision a personal one
        if not qs.exists():
            new_ws = Workspace.objects.create(
                name=f"{user.email.split('@')[0]}'s Workspace",
                type=Workspace.Types.BRAND,
                owner=user
            )
            WorkspaceMembership.objects.create(
                workspace=new_ws,
                user=user,
                role=WorkspaceMembership.Roles.ADMIN
            )
            qs = Workspace.objects.filter(id=new_ws.id)

        return qs

    def perform_create(self, serializer):
        workspace = serializer.save(owner=self.request.user)
        # Owner is automatically given ADMIN membership
        WorkspaceMembership.objects.get_or_create(
            workspace=workspace,
            user=self.request.user,
            defaults={'role': WorkspaceMembership.Roles.ADMIN}
        )

    def perform_update(self, serializer):
        serializer.save()


    # ─── Members Sub-Endpoints ───────────────────────────────────────────────

    @action(detail=True, methods=['get'], url_path='members')
    def list_members(self, request, pk=None):
        workspace = self.get_object()
        memberships = workspace.memberships.select_related('user').all()
        serializer = WorkspaceMemberSerializer(memberships, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['patch'], url_path=r'members/(?P<member_id>\d+)')
    def update_member_role(self, request, pk=None, member_id=None):
        """
        Change role of a workspace member (ADMIN or VIEWER).
        Owner protection rule: The workspace owner's role cannot be demoted or changed.
        """
        workspace = self.get_object()

        # Only workspace owner or workspace admin can change roles
        is_owner = workspace.owner_id == request.user.id
        is_admin = is_owner or workspace.memberships.filter(user=request.user, role=WorkspaceMembership.Roles.ADMIN).exists()
        if not is_admin and not request.user.is_superuser:
            return Response(
                {"detail": "You do not have permission to manage roles in this workspace."},
                status=status.HTTP_403_FORBIDDEN
            )

        membership = workspace.memberships.filter(id=member_id).first()
        if not membership:
            return Response({"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND)

        # OWNER PROTECTION: Workspace owner cannot have their role modified
        if membership.user_id == workspace.owner_id:
            return Response(
                {"detail": "The workspace owner's role cannot be modified."},
                status=status.HTTP_400_BAD_REQUEST
            )

        new_role = request.data.get('role')
        if new_role not in [WorkspaceMembership.Roles.ADMIN, WorkspaceMembership.Roles.VIEWER]:
            return Response(
                {"detail": f"Invalid role. Must be one of: {WorkspaceMembership.Roles.ADMIN}, {WorkspaceMembership.Roles.VIEWER}"},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership.role = new_role
        membership.save(update_fields=['role'])
        serializer = WorkspaceMemberSerializer(membership)
        return Response(serializer.data)

    @action(detail=True, methods=['delete'], url_path=r'members/(?P<member_id>\d+)/remove')
    def remove_member(self, request, pk=None, member_id=None):
        """
        Remove a user from the workspace.
        OWNER PROTECTION:
        - Nobody can remove the owner of the workspace!
        - The owner can remove any user.
        - An ADMIN member can remove VIEWERS or themselves, but cannot remove the owner.
        """
        workspace = self.get_object()
        membership = workspace.memberships.filter(id=member_id).first()
        if not membership:
            return Response({"detail": "Member not found."}, status=status.HTTP_404_NOT_FOUND)

        # OWNER PROTECTION: The workspace owner CANNOT be removed!
        if membership.user_id == workspace.owner_id:
            return Response(
                {"detail": "The workspace owner cannot be removed from their workspace."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Permission check: must be owner, or admin removing non-owner, or user leaving
        is_owner = workspace.owner_id == request.user.id
        is_admin = workspace.memberships.filter(user=request.user, role=WorkspaceMembership.Roles.ADMIN).exists()
        is_self = membership.user_id == request.user.id

        if not (is_owner or is_admin or is_self or request.user.is_superuser):
            return Response(
                {"detail": "You do not have permission to remove this member."},
                status=status.HTTP_403_FORBIDDEN
            )

        membership.delete()
        return Response({"detail": "Member successfully removed from workspace."}, status=status.HTTP_200_OK)

    # ─── Invitations Sub-Endpoints ───────────────────────────────────────────

    @action(detail=True, methods=['get', 'post'], url_path='invitations')
    def invitations(self, request, pk=None):
        workspace = self.get_object()

        # Check write permissions for POST
        is_owner = workspace.owner_id == request.user.id
        is_admin = is_owner or workspace.memberships.filter(user=request.user, role=WorkspaceMembership.Roles.ADMIN).exists()

        if request.method == 'GET':
            invites = workspace.invitations.filter(status=WorkspaceInvitation.Statuses.PENDING)
            serializer = WorkspaceInvitationSerializer(invites, many=True)
            return Response(serializer.data)

        # POST: Send new invite
        if not is_admin and not request.user.is_superuser:
            return Response(
                {"detail": "You do not have permission to invite users to this workspace."},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = SendWorkspaceInvitationSerializer(data=request.data, context={'workspace': workspace})
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email']
        role = serializer.validated_data['role']

        # If a pending invite already exists for this email, revoke old or reuse
        existing_invite = workspace.invitations.filter(
            email__iexact=email,
            status=WorkspaceInvitation.Statuses.PENDING
        ).first()

        if existing_invite and not existing_invite.is_expired:
            # Resend existing
            send_workspace_invitation(existing_invite)
            return Response(
                WorkspaceInvitationSerializer(existing_invite).data,
                status=status.HTTP_200_OK
            )

        # Create new invitation
        invitation = WorkspaceInvitation.objects.create(
            workspace=workspace,
            invited_by=request.user,
            email=email,
            role=role
        )

        # Send email (console in dev, Mailjet in prod)
        send_workspace_invitation(invitation)

        return Response(
            WorkspaceInvitationSerializer(invitation).data,
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['delete'], url_path=r'invitations/(?P<invitation_id>\d+)/revoke')
    def revoke_invitation(self, request, pk=None, invitation_id=None):
        workspace = self.get_object()
        invitation = workspace.invitations.filter(id=invitation_id).first()
        if not invitation:
            return Response({"detail": "Invitation not found."}, status=status.HTTP_404_NOT_FOUND)

        invitation.status = WorkspaceInvitation.Statuses.REVOKED
        invitation.save(update_fields=['status'])
        return Response({"detail": "Invitation revoked."}, status=status.HTTP_200_OK)

    # ─── AI Credit Usage ─────────────────────────────────────────────────────

    @action(detail=True, methods=['get'], url_path='ai-credit-usage')
    def ai_credit_usage(self, request, pk=None):
        workspace = self.get_object()
        usages = workspace.ai_credit_usages.all()
        serializer = AICreditUsageSerializer(usages, many=True)

        totals = usages.aggregate(
            total_tokens_sum=Sum('total_tokens', default=0),
            prompt_tokens_sum=Sum('prompt_tokens', default=0),
            completion_tokens_sum=Sum('completion_tokens', default=0),
            total_cost_sum=Sum('cost', default=0),
        )
        total_tokens = totals['total_tokens_sum']
        prompt_tokens = totals['prompt_tokens_sum']
        completion_tokens = totals['completion_tokens_sum']
        total_cost = float(totals['total_cost_sum'])

        feature_breakdown = {}
        for u in usages:
            feature_breakdown[u.feature] = feature_breakdown.get(u.feature, 0) + u.total_tokens

        return Response({
            'summary': {
                'total_tokens': total_tokens,
                'prompt_tokens': prompt_tokens,
                'completion_tokens': completion_tokens,
                'total_cost': total_cost,
                'calls_count': usages.count(),
            },
            'feature_breakdown': feature_breakdown,
            'logs': serializer.data
        })


def _resolve_workspace_invitation(raw_token, lock=False):
    """
    Robustly resolves a WorkspaceInvitation token.
    Cleans quoted-printable artifacts (e.g. leading '=3D' or '3D', trailing '=')
    and supports unique prefix matching if email clients truncated the token at a soft line-break.
    """
    if not raw_token:
        return None
    token = str(raw_token).strip().strip("'\"")
    if token.startswith('=3D') or token.startswith('=3d'):
        token = token[3:]
    elif token.startswith('3D') or token.startswith('3d'):
        token = token[2:]
    token = token.rstrip('=')

    # Exact match only (no prefix fallback to prevent token-guessing)
    qs = WorkspaceInvitation.objects.select_related('workspace', 'invited_by')
    if lock:
        qs = qs.select_for_update()
    return qs.filter(token=token).first()


class AcceptWorkspaceInvitationView(generics.GenericAPIView):
    """
    Inspects (GET) and accepts (POST) a workspace invitation:
    - GET: Returns invitation details, workspace info, and whether the invitee email
      already has an existing account on Sentrimetri.
    - POST:
      - If user already exists: adds user directly to the workspace with the designated role,
        marks invitation ACCEPTED, and issues JWT tokens (no password required).
      - If user is new: creates user account with provided password, personal agency workspace,
        and adds membership to the inviting workspace.
    """
    permission_classes = (permissions.AllowAny,)
    serializer_class = AcceptWorkspaceInvitationSerializer

    def get(self, request):
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(f'rl:invite_get:{ip}', limit=30, window_seconds=3600)
        if not allowed:
            return Response(
                {'detail': 'Too many requests. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        raw_token = request.query_params.get('token', '')
        invitation = _resolve_workspace_invitation(raw_token, lock=True)
        if not invitation:
            return Response(
                {"detail": "Invitation token is invalid."},
                status=status.HTTP_404_NOT_FOUND
            )

        if not invitation.is_valid:
            return Response(
                {"detail": "This invitation has expired or has already been used.", "status": invitation.status},
                status=status.HTTP_400_BAD_REQUEST
            )

        email = invitation.email.strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        is_current_user = bool(
            request.user.is_authenticated and request.user.email.strip().lower() == email
        )
        already_member = bool(
            user and WorkspaceMembership.objects.filter(workspace=invitation.workspace, user=user).exists()
        )

        return Response({
            "valid": True,
            "email": invitation.email,
            "workspace_id": invitation.workspace.id,
            "workspace_name": invitation.workspace.name,
            "workspace_type": invitation.workspace.type,
            "role": invitation.role,
            "inviter_name": invitation.invited_by.get_full_name() or invitation.invited_by.email,
            "user_exists": bool(user),
            "is_current_user": is_current_user,
            "already_member": already_member,
        }, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request):
        from django.core.exceptions import ValidationError as DjangoValidationError
        from apps.billing.models import UserSubscription
        from apps.billing.services.anti_abuse import check_rate_limit, get_client_ip, validate_email_domain
        from apps.billing.services.email_normalize import compute_canonical_hash

        ip = get_client_ip(request) or 'unknown'
        allowed, _rem, retry_after = check_rate_limit(f'rl:invite_accept:{ip}', limit=20, window_seconds=3600)
        if not allowed:
            return Response(
                {'detail': 'Too many invitation acceptance attempts. Please try again later.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(retry_after)},
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        raw_token = serializer.validated_data['token']
        password = serializer.validated_data.get('password')
        full_name = serializer.validated_data.get('full_name', '')

        invitation = _resolve_workspace_invitation(raw_token, lock=True)
        if not invitation:
            return Response(
                {"detail": "Invitation token is invalid."},
                status=status.HTTP_404_NOT_FOUND
            )

        if not invitation.is_valid:
            return Response(
                {"detail": "This invitation has expired or has already been used."},
                status=status.HTTP_400_BAD_REQUEST
            )

        email = invitation.email.strip().lower()
        user = User.objects.filter(email__iexact=email).first()

        if user:
            if not user.is_active:
                return Response(
                    {"detail": "This user account is disabled."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if user.is_platform_admin:
                return Response(
                    {"detail": "Administrator accounts cannot join standard user workspaces."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            is_authenticated_invitee = bool(
                request.user.is_authenticated and request.user.email.strip().lower() == email
            )
            if not is_authenticated_invitee:
                if not password or not user.check_password(password):
                    return Response(
                        {"detail": "Please sign in as this account or provide your current password to accept this invitation."},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
            # Existing user (verified via active session or password): join workspace with designated role
            membership, _ = WorkspaceMembership.objects.get_or_create(
                workspace=invitation.workspace,
                user=user,
                defaults={'role': invitation.role}
            )
            # If user was already a member, ensure role matches
            if membership.role != invitation.role:
                membership.role = invitation.role
                membership.save(update_fields=['role'])
        else:
            try:
                validate_email_domain(email)
            except DjangoValidationError as exc:
                return Response(
                    {"detail": exc.messages[0] if getattr(exc, 'messages', None) else str(exc)},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # New user: requires a password that satisfies Django password validators
            if not password:
                return Response(
                    {"detail": "A password is required to create your account."},
                    status=status.HTTP_400_BAD_REQUEST
                )
            from django.contrib.auth.password_validation import validate_password
            try:
                validate_password(password)
            except DjangoValidationError as exc:
                return Response(
                    {"detail": exc.messages[0] if getattr(exc, 'messages', None) else "Password does not meet complexity requirements."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            base_username = email.split('@')[0]
            username = f"{base_username}_{uuid.uuid4().hex[:6]}"
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=full_name.split(' ')[0] if full_name else '',
                last_name=' '.join(full_name.split(' ')[1:]) if (full_name and len(full_name.split(' ')) > 1) else '',
                role=User.Roles.ADMIN,
                is_email_verified=True,
                signup_ip=ip if ip != 'unknown' else None,
            )

            UserSubscription.objects.get_or_create(
                user=user,
                defaults={
                    'credit_balance': 0,
                    'subscription_credits': 0,
                    'topup_credits': 0,
                    'canonical_email_hash': compute_canonical_hash(email),
                },
            )

            # Every new user gets their own personal agency workspace
            personal_ws = Workspace.objects.create(
                name=f"{base_username.capitalize()}'s Workspace",
                type=Workspace.Types.AGENCY,
                owner=user
            )
            WorkspaceMembership.objects.create(
                workspace=personal_ws,
                user=user,
                role=WorkspaceMembership.Roles.ADMIN
            )

            # Add to invited workspace with designated role
            WorkspaceMembership.objects.create(
                workspace=invitation.workspace,
                user=user,
                role=invitation.role
            )

        # Mark invitation as accepted
        invitation.status = WorkspaceInvitation.Statuses.ACCEPTED
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=['status', 'accepted_at'])

        # Generate JWT tokens for direct login
        refresh = RefreshToken.for_user(user)

        # Return accessible workspaces
        accessible_workspaces = Workspace.objects.filter(
            Q(owner=user) | Q(memberships__user=user)
        ).distinct()

        return Response({
            "message": f"Successfully joined {invitation.workspace.name} as {invitation.role}.",
            "tokens": {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            },
            "user": UserSerializer(user).data,
            "active_workspace_id": invitation.workspace.id,
            "workspaces": WorkspaceSerializer(accessible_workspaces, many=True, context={'request': request}).data,
        }, status=status.HTTP_200_OK)


class BrandViewSet(viewsets.ModelViewSet):
    serializer_class = BrandSerializer
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)

    def get_queryset(self):
        workspace_id = self.request.query_params.get('workspace_id')
        qs = Brand.objects.filter(
            Q(workspace__owner=self.request.user) | Q(workspace__memberships__user=self.request.user)
        ).distinct()
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        from apps.billing.services.enforcement import user_can_access_workspace

        workspace = serializer.validated_data.get('workspace')
        if not user_can_access_workspace(self.request.user, workspace):
            raise PermissionDenied("You do not have admin permission to create brands in this workspace.")
        serializer.save()


from rest_framework.views import APIView

class UserNotificationView(APIView):
    """
    Returns real dynamic in-app notifications aggregated from real workspace events:
    - Generated reports (completed/failed)
    - Live deliverable polling and comment ingestion (FetchJob)
    - Campaign status transitions
    - Creator Senti score recalculations
    """
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        from apps.reports.models import GeneratedReport
        from apps.campaigns.models import Campaign, TrackedPost
        from apps.influencers.models import FetchJob, WorkspaceInfluencer

        user = request.user
        workspace_ids = list(
            Workspace.objects.filter(
                Q(owner=user) | Q(memberships__user=user)
            ).values_list('id', flat=True)
        )

        read_ids = set(request.session.get('read_notifications', []))
        notifications = []

        # 1. Real Reports
        reports = GeneratedReport.objects.filter(
            campaign__workspace_id__in=workspace_ids
        ).select_related('campaign').order_by('-generated_at')[:10]

        for r in reports:
            campaign_name = r.campaign.name if r.campaign else 'Campaign'
            notif_id = f"report-{r.id}-{r.status}"
            is_completed = r.status == GeneratedReport.ReportStatus.COMPLETED
            notifications.append({
                'id': notif_id,
                'title': f"{r.get_report_type_display()} {'Ready' if is_completed else r.status.capitalize()}",
                'message': f"PDF report for '{campaign_name}' is compiled and available for client presentation." if is_completed else f"Report generation {r.status.lower()} for '{campaign_name}'.",
                'created_at': r.generated_at.isoformat(),
                'read': notif_id in read_ids,
                'type': 'success' if is_completed else 'alert',
                'url': f"/campaigns/{r.campaign_id}" if r.campaign_id else "/reports",
            })

        # 2. Real Deliverable Ingestions (FetchJob for tracked posts)
        tracked_posts = TrackedPost.objects.filter(
            campaign_inf__campaign__workspace_id__in=workspace_ids
        ).values_list('id', flat=True)

        if tracked_posts:
            jobs = FetchJob.objects.filter(
                entity_type='POST',
                entity_id__in=list(tracked_posts[:50])
            ).order_by('-created_at')[:10]

            for job in jobs:
                notif_id = f"fetch-{job.id}-{job.status}"
                is_done = job.status == 'DONE'
                notifications.append({
                    'id': notif_id,
                    'title': "Deliverable Comments Synced" if is_done else "Deliverable Sync Alert",
                    'message': "Latest comments and sentiment metrics updated for tracked campaign post." if is_done else f"Failed to poll post comments ({job.error_message[:60] if job.error_message else 'Timeout'}).",
                    'created_at': job.created_at.isoformat(),
                    'read': notif_id in read_ids,
                    'type': 'success' if is_done else 'alert',
                    'url': "/campaigns",
                })

        # 3. Real Campaign Status Changes
        campaigns = Campaign.objects.filter(
            workspace_id__in=workspace_ids
        ).order_by('-created_at')[:5]

        for camp in campaigns:
            notif_id = f"camp-{camp.id}-{camp.status}"
            status_text = 'Active Monitoring' if camp.status == 'ACTIVE' else 'Paused' if camp.status in ('STOPPED', 'PAUSED') else 'Proposal Mode'
            notifications.append({
                'id': notif_id,
                'title': f"Campaign {status_text}",
                'message': f"'{camp.name}' is currently in {status_text.lower()} state.",
                'created_at': camp.created_at.isoformat(),
                'read': notif_id in read_ids,
                'type': 'info',
                'url': f"/campaigns/{camp.id}",
            })

        # 4. Real Influencer Senti Scores
        ws_influencers = WorkspaceInfluencer.objects.filter(
            workspace_id__in=workspace_ids
        ).select_related('global_influencer').order_by('-added_at')[:5]

        for wi in ws_influencers:
            inf = wi.global_influencer
            if inf and inf.senti_score:
                notif_id = f"inf-{inf.id}-{inf.senti_score}"
                notifications.append({
                    'id': notif_id,
                    'title': f"Senti Score: {inf.display_name}",
                    'message': f"Resonance authenticity score calculated at {inf.senti_score}/100 across platforms.",
                    'created_at': inf.updated_at.isoformat() if inf.updated_at else wi.added_at.isoformat(),
                    'read': notif_id in read_ids,
                    'type': 'info',
                    'url': f"/influencers/{inf.id}?global=true",
                })

        # Sort all notifications by created_at descending
        notifications.sort(key=lambda x: x['created_at'], reverse=True)
        notifications = notifications[:20]

        # Calculate relative time string
        now = timezone.now()
        for n in notifications:
            dt = timezone.datetime.fromisoformat(n['created_at'])
            diff = now - dt
            seconds = int(diff.total_seconds())
            if seconds < 60:
                n['time'] = 'Just now'
            elif seconds < 3600:
                n['time'] = f"{seconds // 60}m ago"
            elif seconds < 86400:
                n['time'] = f"{seconds // 3600}h ago"
            else:
                n['time'] = f"{seconds // 86400}d ago"

        unread_count = sum(1 for n in notifications if not n['read'])
        return Response({
            'unread_count': unread_count,
            'results': notifications
        })

    def post(self, request):
        """Mark notification(s) as read."""
        notif_id = request.data.get('id')
        read_ids = set(request.session.get('read_notifications', []))
        if notif_id:
            read_ids.add(str(notif_id))
        else:
            all_ids = request.data.get('all_ids', [])
            for aid in all_ids:
                read_ids.add(str(aid))
        request.session['read_notifications'] = list(read_ids)
        request.session.modified = True
        return Response({'message': 'Notifications marked as read.', 'read_count': len(read_ids)})
