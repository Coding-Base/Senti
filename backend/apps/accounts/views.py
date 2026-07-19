from rest_framework import generics, viewsets, permissions, status
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from apps.accounts.models import Workspace, Brand
from apps.accounts.serializers import (
    UserSerializer,
    RegisterSerializer,
    WorkspaceSerializer,
    BrandSerializer,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer


class UserMeView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):
        return self.request.user


class WorkspaceViewSet(viewsets.ModelViewSet):
    serializer_class = WorkspaceSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        # Users can manage workspaces they own
        qs = Workspace.objects.filter(owner=self.request.user)
        if not qs.exists():
            # Auto-create a default workspace
            default_ws = Workspace.objects.create(
                name=f"{self.request.user.username.capitalize()}'s Workspace",
                type='BRAND',
                owner=self.request.user
            )
            # Create a default brand client for this workspace too so they can create campaigns!
            Brand.objects.create(
                workspace=default_ws,
                name=f"{self.request.user.username.capitalize()} Brand"
            )
            qs = Workspace.objects.filter(owner=self.request.user)
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class BrandViewSet(viewsets.ModelViewSet):
    serializer_class = BrandSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        # Filter brands by workspaces owned by the user
        workspace_id = self.request.query_params.get('workspace_id')
        qs = Brand.objects.filter(workspace__owner=self.request.user)
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs
