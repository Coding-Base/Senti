from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.campaigns.models import Campaign, CampaignInfluencer, TrackedPost
from apps.accounts.permissions import IsWorkspaceAdmin
from apps.campaigns.serializers import (
    CampaignSerializer,
    CampaignCreateSerializer,
    CampaignInfluencerSerializer,
    LinkCaptureSerializer,
    TrackedPostSerializer,
)
from apps.influencers.services.benchmark_engine import BenchmarkEngine


class CampaignViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)


    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return CampaignCreateSerializer
        return CampaignSerializer

    def get_queryset(self):
        from django.db.models import Q
        workspace_id = self.request.query_params.get('workspace_id')
        # Filter campaigns that belong to workspaces owned or membered by the user
        qs = Campaign.objects.filter(
            Q(workspace__owner=self.request.user) | Q(workspace__memberships__user=self.request.user)
        ).distinct()
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs


    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save()
        
        response_serializer = CampaignSerializer(campaign)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def add_influencer(self, request, pk=None):
        campaign = self.get_object()
        influencer_id = request.data.get('influencer_id')
        fee = request.data.get('fee', 0.00)

        if not influencer_id:
            return Response({'error': 'influencer_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        ci, created = CampaignInfluencer.objects.get_or_create(
            campaign=campaign,
            influencer_id=influencer_id,
            defaults={'fee': fee}
        )
        if not created:
            ci.fee = fee
            ci.save()

        return Response(CampaignInfluencerSerializer(ci).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def remove_influencer(self, request, pk=None):
        campaign = self.get_object()
        influencer_id = request.data.get('influencer_id')

        if not influencer_id:
            return Response({'error': 'influencer_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        CampaignInfluencer.objects.filter(campaign=campaign, influencer_id=influencer_id).delete()
        return Response({'success': True}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def capture_link(self, request, pk=None):
        campaign = self.get_object()
        # Mix campaign in validated data
        serializer = LinkCaptureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        post = serializer.save()
        
        return Response(TrackedPostSerializer(post).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], url_path='compare-post/(?P<post_id>[^/.]+)')
    def post_comparison(self, request, post_id=None):
        """Compares a specific post metrics against organic benchmarks."""
        try:
            post = TrackedPost.objects.get(pk=post_id, campaign_inf__campaign__workspace__owner=request.user)
        except TrackedPost.DoesNotExist:
            return Response({'error': 'Tracked post not found'}, status=status.HTTP_404_NOT_FOUND)

        comparison = BenchmarkEngine.compare_post_to_benchmark(post)
        return Response(comparison, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def sentiment_breakdown(self, request, pk=None):
        campaign = self.get_object()
        posts = TrackedPost.objects.filter(campaign_inf__campaign=campaign)
        
        pos = sum(p.sentiment_positive for p in posts)
        neu = sum(p.sentiment_neutral for p in posts)
        neg = sum(p.sentiment_negative for p in posts)
        
        brand_pos = sum(p.brand_sentiment_pos for p in posts)
        brand_neg = sum(p.brand_sentiment_neg for p in posts)

        return Response({
            'overall_sentiment': {
                'positive': pos,
                'neutral': neu,
                'negative': neg,
                'total': pos + neu + neg
            },
            'brand_perception': {
                'positive': brand_pos,
                'negative': brand_neg
            }
        })
