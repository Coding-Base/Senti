from rest_framework import permissions
from apps.accounts.models import WorkspaceMembership

class IsWorkspaceAdmin(permissions.BasePermission):
    """
    Custom permission to only allow workspace admins to edit/create/delete objects.
    Viewers only have read-only access.
    """
    def has_permission(self, request, view):
        # 1. Allow access to authenticated users
        if not request.user or not request.user.is_authenticated:
            return False

        # 2. Allow all safe HTTP methods (GET, HEAD, OPTIONS)
        if request.method in permissions.SAFE_METHODS:
            return True

        # 3. For modifying requests, check workspace role
        workspace_id = (
            request.data.get('workspace_id') or 
            request.data.get('workspace') or 
            request.query_params.get('workspace_id') or 
            request.query_params.get('workspace')
        )
        
        # If no workspace_id is provided, try finding it via campaign_id if present
        if not workspace_id and request.data.get('campaign_id'):
            from apps.campaigns.models import Campaign
            try:
                campaign = Campaign.objects.get(pk=request.data.get('campaign_id'))
                workspace_id = campaign.workspace_id
            except Campaign.DoesNotExist:
                pass

        if not workspace_id:
            # For viewsets, we can also check if there's a primary key in the URL
            # In that case, has_object_permission will be called next, so return True here
            if view.kwargs.get('pk'):
                return True
            return False


        # Query membership
        membership = WorkspaceMembership.objects.filter(
            workspace_id=workspace_id,
            user=request.user
        ).first()

        return membership is not None and membership.role == WorkspaceMembership.Roles.ADMIN

    def has_object_permission(self, request, view, obj):
        # Allow safe methods
        if request.method in permissions.SAFE_METHODS:
            return True

        # For write methods, find the workspace associated with the object
        workspace = None
        if obj.__class__.__name__ == 'Workspace':
            workspace = obj
        elif hasattr(obj, 'workspace'):
            workspace = obj.workspace
        elif hasattr(obj, 'campaign_inf') and hasattr(obj.campaign_inf, 'campaign'):
            workspace = obj.campaign_inf.campaign.workspace
        elif hasattr(obj, 'campaign') and hasattr(obj.campaign, 'workspace'):
            workspace = obj.campaign.workspace
        elif hasattr(obj, 'influencer') and hasattr(obj.influencer, 'workspace'):
            workspace = obj.influencer.workspace


        if not workspace:
            return False

        membership = WorkspaceMembership.objects.filter(
            workspace=workspace,
            user=request.user
        ).first()

        return membership is not None and membership.role == WorkspaceMembership.Roles.ADMIN
