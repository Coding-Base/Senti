from django.db.models import Q
from rest_framework import generics, viewsets, permissions, status
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from apps.accounts.models import Workspace, Brand, WorkspaceMembership
from apps.accounts.permissions import IsWorkspaceAdmin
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
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)

    def get_queryset(self):
        # Users can manage workspaces they own or belong to as members
        qs = Workspace.objects.filter(
            Q(owner=self.request.user) | Q(memberships__user=self.request.user)
        ).distinct()
        
        if not qs.exists():
            # Auto-create a default workspace
            default_ws = Workspace.objects.create(
                name=f"{self.request.user.username.capitalize()}'s Workspace",
                type='BRAND',
                owner=self.request.user
            )
            # Create a membership record
            WorkspaceMembership.objects.create(
                workspace=default_ws,
                user=self.request.user,
                role=WorkspaceMembership.Roles.ADMIN
            )
            # Create a default brand client for this workspace too so they can create campaigns!
            Brand.objects.create(
                workspace=default_ws,
                name=f"{self.request.user.username.capitalize()} Brand"
            )
            qs = Workspace.objects.filter(
                Q(owner=self.request.user) | Q(memberships__user=self.request.user)
            ).distinct()
        return qs

    def perform_create(self, serializer):
        workspace = serializer.save(owner=self.request.user)
        # Create membership
        WorkspaceMembership.objects.create(
            workspace=workspace,
            user=self.request.user,
            role=WorkspaceMembership.Roles.ADMIN
        )



class BrandViewSet(viewsets.ModelViewSet):
    serializer_class = BrandSerializer
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)

    def get_queryset(self):
        # Filter brands by workspaces owned or membershiped by the user
        workspace_id = self.request.query_params.get('workspace_id')
        qs = Brand.objects.filter(
            Q(workspace__owner=self.request.user) | Q(workspace__memberships__user=self.request.user)
        ).distinct()
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs


