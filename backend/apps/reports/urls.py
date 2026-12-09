from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.reports.views import GeneratedReportViewSet
from apps.reports.views_workspace_store import WorkspaceStoreViewSet
from apps.reports.views_slide_deck import SlideDeckViewSet

router = DefaultRouter()
router.register('workspace-store', WorkspaceStoreViewSet, basename='workspace-store')
router.register('decks', SlideDeckViewSet, basename='slide-deck')
router.register('', GeneratedReportViewSet, basename='report')

urlpatterns = [
    path('', include(router.urls)),
]
