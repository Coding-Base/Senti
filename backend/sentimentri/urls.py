from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenRefreshView,
)
from apps.integrations import webhooks
from apps.accounts.views import UserNotificationView, ThrottledTokenObtainPairView
from apps.admin_panel.tutorial_views import PublicTutorialListView

api_patterns = [
    # Auth
    path('auth/token/', ThrottledTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/', include('apps.accounts.urls')),
    path('notifications/', UserNotificationView.as_view(), name='user_notifications'),
    path('tutorials/', PublicTutorialListView.as_view(), name='tutorials_list'),
    # Apps
    path('influencers/', include('apps.influencers.urls')),
    path('campaigns/', include('apps.campaigns.urls')),
    path('sentiment/', include('apps.sentiment.urls')),
    path('scoring/', include('apps.scoring.urls')),
    path('reports/', include('apps.reports.urls')),
    path('admin/', include('apps.admin_panel.urls')),
    # Billing & Credit Engine
    path('billing/', include('apps.billing.urls')),
    # Autonomous Worker Microservice Webhook
    path('webhooks/worker-callback/', webhooks.worker_callback_view, name='worker_callback'),
]

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include(api_patterns)),
    path('', include('django_prometheus.urls')),
]
