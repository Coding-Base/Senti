from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.accounts.views import RegisterView, UserMeView, WorkspaceViewSet, BrandViewSet

router = DefaultRouter()
router.register('workspaces', WorkspaceViewSet, basename='workspace')
router.register('brands', BrandViewSet, basename='brand')

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('me/', UserMeView.as_view(), name='user_me'),
    path('', include(router.urls)),
]
