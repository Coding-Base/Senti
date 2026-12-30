from django.urls import path, include
from rest_framework.routers import DefaultRouter

from apps.admin_panel.views import (
    AdminRegisterView,
    AdminAcceptInviteView,
    AdminLoginView,
    AdminMeView,
    AdminDashboardOverviewView,
    AdminNotificationView,
    AdminUserViewSet,
    AdminInvitationViewSet,
    AdminWorkspaceViewSet,
    AdminCampaignViewSet,
    AdminInfluencerViewSet,
    AdminReportViewSet,
    SystemHealthView,
    ScraperJobsView,
    RetryJobView,
    ErrorPostsView,
    RetryPostView,
    DeleteErrorPostView,
    PollingQueueView,
    PlatformPollingDefaultsView,
    DatabaseStatsView,
    SystemConfigViewSet,
    EnvironmentConfigView,
    AuditLogsView,
    ApiSpendView,
    TestApiKeysView,
    CampaignPipelineCostsOverviewView,
    CampaignPipelineCostDetailView,
    CeleryMetricsView,
    DjangoPerformanceMetricsView,
)
from apps.admin_panel.billing_views import (
    AdminSubscriptionPlanViewSet,
    AdminTopUpConfigView,
    AdminTopUpPackViewSet,
    AdminBillingOverviewView,
    AdminBillingTransactionsView,
    AdminBlockedDomainViewSet,
    AdminIPBlacklistViewSet,
)
from apps.admin_panel.tutorial_views import AdminTutorialVideoViewSet

router = DefaultRouter()
router.register('users', AdminUserViewSet, basename='admin-users')
router.register('invitations', AdminInvitationViewSet, basename='admin-invitations')
router.register('workspaces', AdminWorkspaceViewSet, basename='admin-workspaces')
router.register('campaigns', AdminCampaignViewSet, basename='admin-campaigns')
router.register('influencers', AdminInfluencerViewSet, basename='admin-influencers')
router.register('reports', AdminReportViewSet, basename='admin-reports')
router.register('configs', SystemConfigViewSet, basename='admin-configs')
router.register('billing/plans', AdminSubscriptionPlanViewSet, basename='admin-billing-plans')
router.register('billing/topup-packs', AdminTopUpPackViewSet, basename='admin-billing-topup-packs')
router.register('billing/blocked-domains', AdminBlockedDomainViewSet, basename='admin-billing-blocked-domains')
router.register('billing/ip-blacklist', AdminIPBlacklistViewSet, basename='admin-billing-ip-blacklist')
router.register('tutorials', AdminTutorialVideoViewSet, basename='admin-tutorials')

urlpatterns = [
    # Auth & Invitations
    path('auth/register/', AdminRegisterView.as_view(), name='admin-register'),
    path('auth/accept-invite/', AdminAcceptInviteView.as_view(), name='admin-accept-invite'),
    path('auth/login/', AdminLoginView.as_view(), name='admin-login'),
    path('auth/me/', AdminMeView.as_view(), name='admin-me'),

    # Overview & Notifications
    path('dashboard/overview/', AdminDashboardOverviewView.as_view(), name='admin-dashboard-overview'),
    path('notifications/', AdminNotificationView.as_view(), name='admin-notifications'),

    # Developer Tools & Monitoring
    path('system/health/', SystemHealthView.as_view(), name='admin-system-health'),
    path('system/scraper-jobs/', ScraperJobsView.as_view(), name='admin-scraper-jobs'),
    path('system/retry-job/<int:pk>/', RetryJobView.as_view(), name='admin-retry-job'),
    path('system/error-posts/', ErrorPostsView.as_view(), name='admin-error-posts'),
    path('system/retry-post/<int:pk>/', RetryPostView.as_view(), name='admin-retry-post'),
    path('system/error-posts/<int:pk>/', DeleteErrorPostView.as_view(), name='admin-delete-error-post'),
    path('system/polling-queue/', PollingQueueView.as_view(), name='admin-polling-queue'),
    path('system/polling-defaults/', PlatformPollingDefaultsView.as_view(), name='admin-polling-defaults'),
    path('system/db-stats/', DatabaseStatsView.as_view(), name='admin-db-stats'),
    path('system/api-spend/', ApiSpendView.as_view(), name='admin-api-spend'),
    path('system/test-keys/', TestApiKeysView.as_view(), name='admin-test-keys'),
    path('system/celery-metrics/', CeleryMetricsView.as_view(), name='admin-celery-metrics'),
    path('system/performance/', DjangoPerformanceMetricsView.as_view(), name='admin-performance'),

    # Campaign Pipeline Lifecycle Accounting
    path('campaigns/pipeline-costs/', CampaignPipelineCostsOverviewView.as_view(), name='admin-campaigns-pipeline-costs'),
    path('campaigns/<int:pk>/pipeline-costs/', CampaignPipelineCostDetailView.as_view(), name='admin-campaign-pipeline-cost-detail'),

    # Configurations & Audit
    path('system/environment/', EnvironmentConfigView.as_view(), name='admin-environment'),
    path('audit-logs/', AuditLogsView.as_view(), name='admin-audit-logs'),

    # Billing, Plans & Anti-Abuse Management
    path('billing/overview/', AdminBillingOverviewView.as_view(), name='admin-billing-overview'),
    path('billing/transactions/', AdminBillingTransactionsView.as_view(), name='admin-billing-transactions'),
    path('billing/topup-config/', AdminTopUpConfigView.as_view(), name='admin-billing-topup-config'),

    # Router CRUD endpoints
    path('', include(router.urls)),
]
