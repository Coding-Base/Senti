from django.db.models import Q
from rest_framework import generics, viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from apps.accounts.models import Workspace, Brand, WorkspaceMembership, AICreditUsage
from apps.accounts.permissions import IsWorkspaceAdmin
from apps.accounts.serializers import (
    UserSerializer,
    RegisterSerializer,
    WorkspaceSerializer,
    BrandSerializer,
    AICreditUsageSerializer,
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
        
        return qs

    def perform_create(self, serializer):
        workspace = serializer.save(owner=self.request.user)
        # Create membership
        WorkspaceMembership.objects.create(
            workspace=workspace,
            user=self.request.user,
            role=WorkspaceMembership.Roles.ADMIN
        )

    @action(detail=True, methods=['get'], url_path='ai-credit-usage')
    def ai_credit_usage(self, request, pk=None):
        workspace = self.get_object()
        usages = workspace.ai_credit_usages.all()
        serializer = AICreditUsageSerializer(usages, many=True)
        
        # Calculate summary statistics
        from django.db.models import Sum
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
        
        # Breakdown by feature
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


