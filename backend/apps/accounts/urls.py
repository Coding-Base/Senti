from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.accounts.views import (
    RegisterView,
    VerifyEmailView,
    ResendVerificationView,
    UserMeView,
    ChangePasswordView,
    ForgotPasswordView,
    ResetPasswordView,
    WorkspaceViewSet,
    BrandViewSet,
    AcceptWorkspaceInvitationView,
)
from apps.accounts.google_auth import GoogleAuthView

router = DefaultRouter()
router.register('workspaces', WorkspaceViewSet, basename='workspace')
router.register('brands', BrandViewSet, basename='brand')

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('google/', GoogleAuthView.as_view(), name='google_auth'),
    path('verify-email/', VerifyEmailView.as_view(), name='verify_email'),
    path('resend-verification/', ResendVerificationView.as_view(), name='resend_verification'),
    path('me/', UserMeView.as_view(), name='user_me'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='forgot_password'),
    path('reset-password/', ResetPasswordView.as_view(), name='reset_password'),
    path('invitations/accept/', AcceptWorkspaceInvitationView.as_view(), name='accept_workspace_invite'),
    path('accept-invite/', AcceptWorkspaceInvitationView.as_view(), name='accept_workspace_invite_alias'),
    path('', include(router.urls)),
]
