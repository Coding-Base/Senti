from rest_framework import permissions
from apps.accounts.models import WorkspaceMembership

def _is_super_admin(user) -> bool:
    return bool(
        getattr(user, 'is_superuser', False)
        or (getattr(user, 'is_platform_admin', False) and getattr(user, 'admin_role', None) == 'SUPER_ADMIN')
    )


class IsWorkspaceAdmin(permissions.BasePermission):
    """
    Custom permission to only allow workspace admins to edit/create/delete objects.
    Viewers only have read-only access.
    """
    def has_permission(self, request, view):
        # 1. Allow access to authenticated users
        if not request.user or not request.user.is_authenticated:
            return False

        # 2. Only platform superusers and SUPER_ADMINs have cross-tenant bypass
        if _is_super_admin(request.user):
            return True

        # Allow any authenticated user to create a new workspace
        if getattr(view, 'action', None) == 'create' and view.__class__.__name__ == 'WorkspaceViewSet':
            return True

        # 3. Allow safe HTTP methods (object-level & queryset-level checks still enforce tenant isolation)
        if request.method in permissions.SAFE_METHODS:
            return True

        # 4. For modifying requests, check workspace role
        workspace_id = (
            request.data.get('workspace_id') or 
            request.data.get('workspace') or 
            request.query_params.get('workspace_id') or 
            request.query_params.get('workspace')
        )
        
        # If no workspace_id is provided, try finding it via campaign_id if present
        campaign_pk = request.data.get('campaign_id') or view.kwargs.get('campaign_id')
        if not workspace_id and campaign_pk:
            from apps.campaigns.models import Campaign
            try:
                campaign = Campaign.objects.get(pk=int(campaign_pk))
                workspace_id = campaign.workspace_id
            except (Campaign.DoesNotExist, TypeError, ValueError):
                return False

        if not workspace_id:
            if view.kwargs.get('pk'):
                return True
            return False

        try:
            workspace_id_int = int(workspace_id)
        except (TypeError, ValueError):
            return False

        from apps.accounts.models import Workspace
        ws = Workspace.objects.filter(id=workspace_id_int).first()
        if ws and (ws.owner == request.user or ws.memberships.filter(user=request.user, role='ADMIN').exists()):
            return True

        # Query membership
        membership = WorkspaceMembership.objects.filter(
            workspace_id=workspace_id,
            user=request.user
        ).first()

        return membership is not None and membership.role in [WorkspaceMembership.Roles.ADMIN, 'ADMIN']

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False

        if _is_super_admin(request.user):
            return True

        # Find the workspace associated with the object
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

        if workspace.owner == request.user:
            return True

        membership = WorkspaceMembership.objects.filter(
            workspace=workspace,
            user=request.user
        ).first()

        if request.method in permissions.SAFE_METHODS:
            return membership is not None

        return membership is not None and membership.role in [WorkspaceMembership.Roles.ADMIN, 'ADMIN']


class IsWorkspaceOwner(permissions.BasePermission):
    """
    Allows access only to the explicit owner of the workspace.
    Used for destructive operations like deleting the workspace or managing admin roles.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if _is_super_admin(request.user):
            return True

        workspace_id = (
            view.kwargs.get('workspace_pk') or
            view.kwargs.get('workspace_id') or
            view.kwargs.get('pk') or
            request.data.get('workspace_id') or
            request.query_params.get('workspace_id')
        )
        if not workspace_id:
            return True

        try:
            workspace_id_int = int(workspace_id)
        except (TypeError, ValueError):
            return False

        from apps.accounts.models import Workspace
        ws = Workspace.objects.filter(id=workspace_id_int).first()
        return ws is not None and ws.owner == request.user

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False

        if _is_super_admin(request.user):
            return True

        workspace = obj if obj.__class__.__name__ == 'Workspace' else getattr(obj, 'workspace', None)
        if not workspace:
            return False
        return workspace.owner == request.user

