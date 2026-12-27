import html
from django.db.models import F, Q
from django.http import HttpResponse
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from apps.influencers.models import Influencer, OrganicBenchmark
from apps.scoring.models import CentiScoreHistory
from apps.accounts.permissions import IsWorkspaceAdmin
from apps.influencers.services.avatar_storage import (
    ALLOWED_IMAGE_EXTENSIONS,
    fetch_remote_avatar_bytes,
    is_stored_avatar_ref,
    load_stored_avatar_bytes,
)
from apps.influencers.serializers import (
    InfluencerSerializer,
    AddInfluencerSerializer,
    OrganicBenchmarkSerializer,
)


def _avatar_http_response(data: bytes | str, content_type: str, max_age: int = 86400) -> HttpResponse:
    resp = HttpResponse(data, content_type=content_type)
    resp['Cache-Control'] = f'public, max-age={max_age}'
    resp['X-Content-Type-Options'] = 'nosniff'
    resp['Content-Security-Policy'] = "default-src 'none'; sandbox"
    return resp


def _serve_avatar_proxy(display_name: str, avatar_url: str | None):
    """SSRF-hardened avatar proxy shared between workspace and global influencer endpoints."""
    def _fallback_svg():
        clean_name = (display_name or 'Creator').strip()
        parts = clean_name.split()
        raw_initials = (parts[0][0] + (parts[1][0] if len(parts) > 1 else ''))[:2].upper() if clean_name else 'CR'
        initials = html.escape(raw_initials, quote=True)
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
          <defs>
            <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#18181b"/>
              <stop offset="100%" stop-color="#27272a"/>
            </linearGradient>
          </defs>
          <rect width="160" height="160" rx="80" fill="url(#g)"/>
          <text x="50%" y="54%" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="52" font-weight="700" fill="#fafafa" text-anchor="middle" dominant-baseline="middle">{initials}</text>
        </svg>'''
        return _avatar_http_response(svg, 'image/svg+xml', max_age=3600)

    if is_stored_avatar_ref(avatar_url):
        stored = load_stored_avatar_bytes(avatar_url)
        if not stored:
            return _fallback_svg()
        data, raw_ct = stored
        clean_ct = (raw_ct or '').split(';')[0].strip().lower()
        if clean_ct not in ALLOWED_IMAGE_EXTENSIONS:
            return _fallback_svg()
        return _avatar_http_response(data, clean_ct, max_age=86400)

    fetched = fetch_remote_avatar_bytes(avatar_url, timeout=5) if avatar_url else None
    if not fetched:
        return _fallback_svg()

    data, raw_ct = fetched
    clean_ct = (raw_ct or '').split(';')[0].strip().lower()
    if clean_ct not in ALLOWED_IMAGE_EXTENSIONS:
        return _fallback_svg()
    return _avatar_http_response(data, clean_ct, max_age=86400)


def _maybe_queue_stale_refresh(global_inf, workspace):
    """
    Under a row lock, check if `global_inf` is stale and not already scraping.
    If `workspace` has sufficient credits, deduct and queue `refresh_global_influencer_task`.
    Returns (is_stale, age_display, refresh_queued, stale_message).
    """
    from django.db import transaction
    from apps.influencers.models import GlobalInfluencer

    if global_inf is None:
        return False, "", False, ""

    refresh_queued = False
    stale_message = ""
    with transaction.atomic():
        locked_gi = GlobalInfluencer.objects.select_for_update().get(pk=global_inf.pk)
        is_stale = locked_gi.is_data_stale
        age_display = locked_gi.age_display
        if is_stale:
            if locked_gi.scrape_in_progress:
                refresh_queued = True
                stale_message = (
                    f"The current details for {locked_gi.display_name} are {age_display}. "
                    f"A background refresh is already in progress."
                )
            elif workspace is not None:
                from apps.billing.models import CreditLedger
                from apps.billing.services.enforcement import (
                    calculate_profile_pull_credits,
                    check_and_deduct_for_workspace,
                    make_ledger_ref,
                )

                required = calculate_profile_pull_credits(
                    locked_gi.ig_handle, locked_gi.tiktok_handle, locked_gi.x_handle
                )
                ok, _avail = check_and_deduct_for_workspace(
                    workspace=workspace,
                    required_credits=required,
                    entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                    description=f"Refresh stale catalog influencer {locked_gi.display_name}",
                    reference=make_ledger_ref('catalog_refresh', locked_gi.id),
                )
                if ok:
                    locked_gi.scrape_in_progress = True
                    locked_gi.save(update_fields=['scrape_in_progress'])
                    from tasks.influencer_tasks import refresh_global_influencer_task
                    transaction.on_commit(lambda gid=locked_gi.id: refresh_global_influencer_task.delay(gid))
                    refresh_queued = True
                    stale_message = (
                        f"The current details for {locked_gi.display_name} are {age_display}. "
                        f"A background update has been started to refresh comments, sentiment, and Senti score. "
                        f"You can proceed with the current details in the meantime."
                    )
                else:
                    stale_message = (
                        f"The cached details for {locked_gi.display_name} are {age_display}. "
                        f"Top up credits to run a fresh SociaVault refresh."
                    )
            else:
                stale_message = (
                    f"The current metrics for {locked_gi.display_name} are {age_display}. "
                    f"Use Refresh to fetch the latest social metrics and recalculate Senti Score."
                )

    return is_stale, age_display, refresh_queued, stale_message


def _check_global_catalog_access(request, workspace_id=None):
    """
    Verify caller belongs to the target workspace (if provided) and has > 0 credits
    to browse the global creator catalog. Platform admins bypass credit gate.
    Returns None if authorized, or a DRF Response (403/404/402) if blocked.
    """
    from django.db.models import Q
    from apps.accounts.models import Workspace
    from apps.billing.services import wallet
    from apps.billing.services.enforcement import (
        build_insufficient_credits_response,
        require_workspace_credits,
    )

    user = request.user
    is_admin = bool(
        getattr(user, 'is_superuser', False)
        or getattr(user, 'is_staff', False)
        or getattr(user, 'is_platform_admin', False)
    )

    if workspace_id is None or str(workspace_id).strip() == '':
        workspace_id = request.headers.get('X-Workspace-ID')

    if workspace_id is not None and str(workspace_id).strip() != '':
        workspace = Workspace.objects.select_related('owner').filter(id=workspace_id).first()
        if workspace is None:
            return Response({"error": "Workspace not found."}, status=status.HTTP_404_NOT_FOUND)
        has_membership = (
            is_admin
            or workspace.owner_id == user.id
            or workspace.memberships.filter(user=user).exists()
        )
        if not has_membership:
            return Response(
                {"detail": "You do not have permission to access this workspace."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if is_admin:
            return None
        return require_workspace_credits(workspace, 1, action='access the global creator catalog')

    if is_admin:
        return None

    if wallet.has_sufficient_credits(user, 1):
        return None

    # Allow members of funded workspaces even if workspace_id param was omitted
    funded_ws = Workspace.objects.filter(
        Q(owner=user) | Q(memberships__user=user)
    ).select_related('owner').distinct()
    for ws in funded_ws:
        if ws.owner and wallet.has_sufficient_credits(ws.owner, 1):
            return None

    return build_insufficient_credits_response(
        required=1,
        available=wallet.get_balance(user),
        action='access the global creator catalog',
    )


def _catalog_serializer_context(request, workspace_id=None):
    """Build serializer context with precomputed workspace link maps to avoid N+1 queries."""
    from apps.billing.services.enforcement import has_enterprise_plan
    from apps.influencers.models import WorkspaceInfluencer
    ctx = {
        'request': request,
        'workspace_id': workspace_id,
        'has_enterprise_authenticity': has_enterprise_plan(request=request, workspace_id=workspace_id),
    }
    if workspace_id:
        ctx['in_workspace_ids'] = set(
            WorkspaceInfluencer.objects.filter(workspace_id=workspace_id)
            .values_list('global_influencer_id', flat=True)
        )
        ctx['workspace_influencer_map'] = dict(
            Influencer.objects.filter(workspace_id=workspace_id, global_influencer__isnull=False)
            .values_list('global_influencer_id', 'id')
        )
    return ctx


class InfluencerViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsWorkspaceAdmin)


    def get_serializer_class(self):
        if self.action == 'create':
            return AddInfluencerSerializer
        return InfluencerSerializer

    def get_queryset(self):
        from django.db.models import Q
        workspace_id = self.request.query_params.get('workspace_id') or self.request.headers.get('X-Workspace-ID')
        # Filter influencers that belong to workspaces owned or membered by the user
        qs = Influencer.objects.filter(
            Q(workspace__owner=self.request.user) | Q(workspace__memberships__user=self.request.user)
        ).distinct()
        if workspace_id:
            qs = qs.filter(workspace_id=workspace_id)
        return qs

    def retrieve(self, request, *args, **kwargs):
        from apps.billing.services.enforcement import user_can_access_workspace
        instance = self.get_object()
        global_inf = instance.global_influencer

        allow_refresh = str(request.query_params.get('refresh', 'true')).lower() != 'false'
        can_refresh = allow_refresh and instance.workspace is not None and user_can_access_workspace(request.user, instance.workspace)
        if can_refresh:
            is_stale, age_display, refresh_queued, stale_message = _maybe_queue_stale_refresh(
                global_inf, instance.workspace
            )
            if refresh_queued and global_inf is not None:
                global_inf.refresh_from_db()
        else:
            is_stale = bool(global_inf and global_inf.is_data_stale)
            age_display = global_inf.age_display if global_inf else ""
            refresh_queued = False
            stale_message = ""

        serializer = self.get_serializer(instance)
        data = dict(serializer.data)
        data['is_stale'] = is_stale
        data['age_display'] = age_display
        data['stale_message'] = stale_message
        data['refresh_queued'] = refresh_queued
        return Response(data)

    def list(self, request, *args, **kwargs):
        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        if workspace_id:
            from apps.accounts.models import Workspace
            from apps.accounts.permissions import _is_super_admin
            try:
                workspace_id_int = int(workspace_id)
            except (TypeError, ValueError):
                return Response({'detail': 'Invalid workspace_id.'}, status=status.HTTP_400_BAD_REQUEST)
            ws = Workspace.objects.filter(id=workspace_id_int).first()
            if ws is None:
                return Response({'detail': 'Workspace not found.'}, status=status.HTTP_404_NOT_FOUND)
            if not (
                _is_super_admin(request.user)
                or ws.owner_id == request.user.id
                or ws.memberships.filter(user=request.user).exists()
            ):
                return Response({'detail': 'You do not have access to this workspace.'}, status=status.HTTP_403_FORBIDDEN)
        return super().list(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        from django.db import transaction
        from apps.accounts.models import Workspace
        from apps.billing.models import CreditLedger
        from apps.billing.services.enforcement import (
            build_insufficient_credits_response,
            calculate_profile_pull_credits,
            check_and_deduct_for_workspace,
            make_ledger_ref,
            user_can_access_workspace,
        )
        from apps.influencers.utils import (
            build_existing_influencer_payload,
            extract_handle_from_input,
            find_existing_influencer_for_handles,
        )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        vdata = serializer.validated_data
        workspace = Workspace.objects.filter(id=vdata['workspace_id']).first()
        if workspace is None:
            return Response({"error": "Workspace not found."}, status=status.HTTP_404_NOT_FOUND)
        if not user_can_access_workspace(request.user, workspace):
            return Response(
                {"detail": "You do not have admin permission for this workspace."},
                status=status.HTTP_403_FORBIDDEN,
            )

        ig_handle = extract_handle_from_input(vdata.get('ig_url', ''))
        tiktok_handle = extract_handle_from_input(vdata.get('tiktok_url', ''))
        x_handle = extract_handle_from_input(vdata.get('x_url', ''))

        if not (ig_handle or tiktok_handle or x_handle):
            return Response(
                {"detail": "Please provide at least one valid social media handle or profile URL."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer.context['defer_fetch'] = True
        from django.db import IntegrityError, connection
        import hashlib

        with transaction.atomic():
            # Serialize concurrent requests for the same handle(s) on PostgreSQL to prevent TOCTOU double-charging
            if connection.vendor == 'postgresql':
                lock_keys = sorted(
                    f"{plat}:{h.lower()}"
                    for plat, h in (('ig', ig_handle), ('tt', tiktok_handle), ('x', x_handle))
                    if h
                )
                with connection.cursor() as cursor:
                    for key in lock_keys:
                        digest = hashlib.sha256(key.encode('utf-8')).digest()
                        lock_id = int.from_bytes(digest[:8], byteorder='big', signed=True)
                        cursor.execute("SELECT pg_advisory_xact_lock(%s)", [lock_id])

            existing_match = find_existing_influencer_for_handles(
                workspace_id=workspace.id,
                ig_handle=ig_handle,
                tiktok_handle=tiktok_handle,
                x_handle=x_handle,
                lock=True,
            )
            if existing_match is not None:
                # Do NOT create a new record, do NOT deduct credits, do NOT start ingestion.
                return Response(
                    build_existing_influencer_payload(existing_match, request=request),
                    status=status.HTTP_409_CONFLICT,
                )

            required = calculate_profile_pull_credits(ig_handle, tiktok_handle, x_handle)
            ok, available = check_and_deduct_for_workspace(
                workspace=workspace,
                required_credits=required,
                entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                description=f"Influencer profile pull ({required} platform(s))",
                reference=make_ledger_ref('inf_pull', vdata['workspace_id']),
            )
            if not ok:
                return build_insufficient_credits_response(
                    required=required,
                    available=available,
                    action='pull influencer profile',
                )

            try:
                influencer = serializer.save()
            except IntegrityError:
                transaction.set_rollback(True)
                raced_match = find_existing_influencer_for_handles(
                    workspace_id=workspace.id,
                    ig_handle=ig_handle,
                    tiktok_handle=tiktok_handle,
                    x_handle=x_handle,
                    lock=False,
                )
                if raced_match is not None:
                    return Response(
                        build_existing_influencer_payload(raced_match, request=request),
                        status=status.HTTP_409_CONFLICT,
                    )
                raise

        # Run initial synchronous SociaVault pull OUTSIDE transaction.atomic() so DB locks are never held on HTTP I/O
        if influencer.global_influencer_id:
            from apps.influencers.services.profile_fetcher import ProfileFetcher
            fetched = False
            try:
                fetched = ProfileFetcher().fetch_and_benchmark_global_influencer(influencer.global_influencer_id)
            except Exception:
                fetched = False
            if fetched:
                influencer.refresh_from_db()
            else:
                from tasks.influencer_tasks import fetch_global_influencer_task
                fetch_global_influencer_task.delay(influencer.global_influencer_id)
        
        response_serializer = InfluencerSerializer(influencer, context={'request': request})
        global_inf = influencer.global_influencer
        is_pending = bool(global_inf and global_inf.scrape_in_progress)
        
        is_stale = False
        age_display = ""
        stale_message = ""
        refresh_queued = False

        if global_inf:
            is_stale = global_inf.is_data_stale
            age_display = global_inf.age_display
            if is_stale:
                stale_message = (
                    f"The current details for {influencer.display_name} are {age_display}. "
                    f"A background task is running to refresh comments, sentiment, and Senti score. "
                    f"You can proceed with the current details in the meantime."
                )
                refresh_queued = True

        status_code = status.HTTP_202_ACCEPTED if is_pending and not influencer.senti_score else status.HTTP_201_CREATED
        message = (
            "Creator profiling queued. Polling data from social platforms..."
            if (is_pending and not influencer.senti_score)
            else "Influencer profile successfully created."
        )
        return Response({
            "message": message,
            "influencer": response_serializer.data,
            "status": "processing" if (is_pending and not influencer.senti_score) else "completed",
            "is_stale": is_stale,
            "age_display": age_display,
            "stale_message": stale_message,
            "refresh_queued": refresh_queued,
        }, status=status_code)

    @action(detail=False, methods=['get', 'post'], url_path='check-existing')
    def check_existing(self, request):
        """
        Read-only pre-check to detect whether an influencer matching any of the
        provided social handles / URLs already exists in our database.
        Never creates records, never deducts credits, never queues ingestion.
        """
        from apps.accounts.models import Workspace
        from apps.accounts.permissions import _is_super_admin
        from apps.influencers.utils import (
            build_existing_influencer_payload,
            extract_handle_from_input,
            find_existing_influencer_for_handles,
        )

        data_source = request.data if request.method == 'POST' else request.query_params
        workspace_id = (
            data_source.get('workspace_id')
            or request.query_params.get('workspace_id')
            or request.headers.get('X-Workspace-ID')
        )

        workspace = None
        if workspace_id is not None and str(workspace_id).strip() != '':
            try:
                workspace_id_int = int(workspace_id)
            except (TypeError, ValueError):
                return Response({"detail": "Invalid workspace_id."}, status=status.HTTP_400_BAD_REQUEST)
            workspace = Workspace.objects.filter(id=workspace_id_int).first()
            if workspace is None:
                return Response({"error": "Workspace not found."}, status=status.HTTP_404_NOT_FOUND)
            is_admin = _is_super_admin(request.user)
            has_membership = (
                is_admin
                or workspace.owner_id == request.user.id
                or workspace.memberships.filter(user=request.user).exists()
            )
            if not has_membership:
                return Response(
                    {"detail": "You do not have permission to access this workspace."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        raw_ig = data_source.get('ig_url') or data_source.get('ig_handle') or ''
        raw_tt = data_source.get('tiktok_url') or data_source.get('tiktok_handle') or ''
        raw_x = data_source.get('x_url') or data_source.get('x_handle') or ''

        ig_handle = extract_handle_from_input(raw_ig)
        tiktok_handle = extract_handle_from_input(raw_tt)
        x_handle = extract_handle_from_input(raw_x)

        if not (ig_handle or tiktok_handle or x_handle):
            return Response({"exists": False, "existing_influencer": None}, status=status.HTTP_200_OK)

        match = find_existing_influencer_for_handles(
            workspace_id=workspace.id if workspace else None,
            ig_handle=ig_handle,
            tiktok_handle=tiktok_handle,
            x_handle=x_handle,
            lock=False,
        )
        if match is None:
            return Response({"exists": False, "existing_influencer": None}, status=status.HTTP_200_OK)

        payload = build_existing_influencer_payload(match, request=request)
        return Response({"exists": True, **payload}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='search')
    def search(self, request):
        """
        Search the Global Influencer catalog by handle, display name, or niche.
        Requires at least 1 available credit on the caller's workspace/wallet.
        """
        from django.db.models import Q
        from apps.influencers.models import GlobalInfluencer
        from apps.influencers.serializers import GlobalInfluencerSearchResultSerializer

        q = request.query_params.get('q', '').strip()
        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')

        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        if not q or len(q) < 2:
            return Response([])

        clean_handle = q.lstrip('@').lower()

        qs = GlobalInfluencer.objects.filter(
            Q(display_name__icontains=q) |
            Q(niche__icontains=q) |
            Q(ig_handle__icontains=clean_handle) |
            Q(tiktok_handle__icontains=clean_handle) |
            Q(x_handle__icontains=clean_handle)
        ).prefetch_related('platform_metrics')[:20]

        serializer = GlobalInfluencerSearchResultSerializer(
            qs, many=True, context=_catalog_serializer_context(request, workspace_id)
        )
        return Response(serializer.data)

    @action(detail=False, methods=['get'], url_path='global-catalog')
    def global_catalog(self, request):
        """
        Browse the full Global Influencer catalog — shared platform-wide across all workspaces.
        Supports server-side pagination (page, page_size) and filtering/sorting.
        """
        from django.core.paginator import Paginator
        from django.db.models import Q, Sum, Value
        from django.db.models.functions import Coalesce
        from apps.influencers.models import GlobalInfluencer
        from apps.influencers.serializers import GlobalInfluencerSearchResultSerializer

        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        q = request.query_params.get('q', '').strip()
        tier = request.query_params.get('tier', '').upper()
        niche = request.query_params.get('niche', '').strip()
        platform = request.query_params.get('platform', '').upper()
        platforms_param = request.query_params.get('platforms', '').upper()
        sort_param = request.query_params.get('sort', 'senti_desc').strip()

        qs = GlobalInfluencer.objects.prefetch_related('platform_metrics').annotate(
            followers_sum=Coalesce(Sum('platform_metrics__followers'), Value(0))
        )

        if q:
            clean_handle = q.lstrip('@').lower()
            qs = qs.filter(
                Q(display_name__icontains=q) |
                Q(ig_handle__icontains=clean_handle) |
                Q(tiktok_handle__icontains=clean_handle) |
                Q(x_handle__icontains=clean_handle) |
                Q(niche__icontains=q)
            )

        if tier and tier != 'ALL':
            if tier == 'MEGA':
                qs = qs.filter(followers_sum__gte=1_000_000)
            elif tier == 'MACRO':
                qs = qs.filter(followers_sum__gte=100_000, followers_sum__lt=1_000_000)
            elif tier == 'MICRO':
                qs = qs.filter(followers_sum__gte=10_000, followers_sum__lt=100_000)
            elif tier == 'NANO':
                qs = qs.filter(followers_sum__lt=10_000)
            else:
                qs = qs.filter(senti_label=tier)

        if niche:
            qs = qs.filter(niche__icontains=niche)

        selected_platforms = [p.strip() for p in platforms_param.split(',') if p.strip()] if platforms_param else ([platform] if platform else [])
        for plat in selected_platforms:
            if plat == 'IG':
                qs = qs.filter(ig_handle__isnull=False).exclude(ig_handle='')
            elif plat in ('TT', 'TIKTOK'):
                qs = qs.filter(tiktok_handle__isnull=False).exclude(tiktok_handle='')
            elif plat in ('X', 'TWITTER'):
                qs = qs.filter(x_handle__isnull=False).exclude(x_handle='')

        min_score = request.query_params.get('min_score')
        max_score = request.query_params.get('max_score')
        try:
            if min_score is not None and str(min_score).strip() != '':
                qs = qs.filter(senti_score__gte=int(min_score))
        except (TypeError, ValueError):
            pass
        try:
            if max_score is not None and str(max_score).strip() != '':
                qs = qs.filter(senti_score__lte=int(max_score))
        except (TypeError, ValueError):
            pass

        if sort_param == 'senti_asc':
            qs = qs.order_by('senti_score', '-created_at')
        elif sort_param == 'name_az':
            qs = qs.order_by('display_name', '-created_at')
        elif sort_param == 'followers':
            qs = qs.order_by('-followers_sum', '-senti_score')
        elif sort_param == 'recently_added':
            qs = qs.order_by('-created_at', '-id')
        else:
            qs = qs.order_by('-senti_score', '-created_at')

        has_pagination = ('page' in request.query_params) or ('page_size' in request.query_params)
        if has_pagination:
            try:
                page_num = max(int(request.query_params.get('page', 1)), 1)
            except (TypeError, ValueError):
                page_num = 1
            try:
                page_size = min(max(int(request.query_params.get('page_size', 12)), 1), 48)
            except (TypeError, ValueError):
                page_size = 12

            paginator = Paginator(qs, page_size)
            page_obj = paginator.get_page(page_num)
            serializer = GlobalInfluencerSearchResultSerializer(
                page_obj.object_list, many=True, context=_catalog_serializer_context(request, workspace_id)
            )
            return Response({
                'count': paginator.count,
                'total_pages': paginator.num_pages,
                'current_page': page_obj.number,
                'page_size': page_size,
                'results': serializer.data,
            })

        try:
            limit = min(max(int(request.query_params.get('limit', 100)), 1), 200)
        except (TypeError, ValueError):
            limit = 100

        qs = qs[:limit]
        serializer = GlobalInfluencerSearchResultSerializer(
            qs, many=True, context=_catalog_serializer_context(request, workspace_id)
        )
        return Response(serializer.data)

    @action(detail=False, methods=['get', 'patch'], url_path=r'global/(?P<global_id>\d+)')
    def global_detail(self, request, global_id=None):
        """
        Inspect or update a creator directly by GlobalInfluencer ID.
        GET requires >= 1 credit (no deduction). PATCH requires workspace admin + credits on handle changes.
        """
        from django.db import transaction
        from apps.accounts.models import Workspace
        from apps.billing.models import CreditLedger
        from apps.billing.services.enforcement import (
            InsufficientCreditsAPIException,
            check_and_deduct_for_workspace,
            count_platforms,
            make_ledger_ref,
            user_can_access_workspace,
        )
        from apps.influencers.models import GlobalInfluencer
        from apps.influencers.serializers import GlobalInfluencerDetailSerializer
        from apps.influencers.utils import find_global_influencer_by_handles, sanitize_social_handle

        workspace_id = request.query_params.get('workspace_id') or request.data.get('workspace_id') or request.headers.get('X-Workspace-ID')
        workspace_id_int = None
        if workspace_id is not None and str(workspace_id).strip() != '':
            try:
                workspace_id_int = int(workspace_id)
            except (TypeError, ValueError):
                return Response({'detail': 'Invalid workspace_id.'}, status=status.HTTP_400_BAD_REQUEST)

        if request.method == 'GET':
            gate_err = _check_global_catalog_access(request, workspace_id_int)
            if gate_err is not None:
                return gate_err

        global_inf = GlobalInfluencer.objects.prefetch_related('platform_metrics').filter(pk=global_id).first()
        if not global_inf:
            return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)

        if request.method == 'GET':
            workspace = Workspace.objects.filter(id=workspace_id_int).first() if workspace_id_int else None
            allow_refresh = str(request.query_params.get('refresh', 'true')).lower() != 'false'
            can_refresh = allow_refresh and workspace is not None and user_can_access_workspace(request.user, workspace)
            if can_refresh:
                is_stale, age_display, refresh_queued, stale_message = _maybe_queue_stale_refresh(
                    global_inf, workspace
                )
                if refresh_queued:
                    global_inf.refresh_from_db()
            else:
                is_stale = bool(global_inf.is_data_stale)
                age_display = global_inf.age_display
                refresh_queued = False
                stale_message = ""
            serializer = GlobalInfluencerDetailSerializer(
                global_inf, context=_catalog_serializer_context(request, workspace_id_int)
            )
            data = dict(serializer.data)
            data['is_stale'] = is_stale
            data['age_display'] = age_display
            data['refresh_queued'] = refresh_queued
            data['stale_message'] = stale_message
            return Response(data)

        # PATCH handles on GlobalInfluencer — restricted to platform administrators
        is_platform_admin = bool(
            getattr(request.user, 'is_superuser', False)
            or getattr(request.user, 'is_staff', False)
            or getattr(request.user, 'is_platform_admin', False)
        )
        if not is_platform_admin:
            return Response(
                {'detail': 'Only platform administrators can modify shared global creator records.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        old_handles = (
            sanitize_social_handle(global_inf.ig_handle or ''),
            sanitize_social_handle(global_inf.tiktok_handle or ''),
            sanitize_social_handle(global_inf.x_handle or ''),
        )
        new_ig = sanitize_social_handle(request.data.get('ig_handle', global_inf.ig_handle) or '') if 'ig_handle' in request.data else old_handles[0]
        new_tt = sanitize_social_handle(request.data.get('tiktok_handle', global_inf.tiktok_handle) or '') if 'tiktok_handle' in request.data else old_handles[1]
        new_x = sanitize_social_handle(request.data.get('x_handle', global_inf.x_handle) or '') if 'x_handle' in request.data else old_handles[2]
        candidate_handles = (new_ig, new_tt, new_x)

        if not any(candidate_handles):
            return Response(
                {'detail': 'At least one social media handle is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Prevent silent IntegrityError when updated handle already belongs to another catalog entry
        if old_handles != candidate_handles:
            conflict = find_global_influencer_by_handles(
                new_ig or None, new_tt or None, new_x or None
            )
            if conflict and conflict.id != global_inf.id:
                return Response(
                    {'detail': f"One of those social handles is already associated with '{conflict.display_name}' in the global catalog."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        with transaction.atomic():
            locked_gi = GlobalInfluencer.objects.select_for_update().get(pk=global_inf.pk)
            if old_handles != candidate_handles:
                locked_gi.ig_handle = new_ig or None
                locked_gi.tiktok_handle = new_tt or None
                locked_gi.x_handle = new_x or None
                locked_gi.last_fetch_error = None
                locked_gi.consecutive_fetch_failures = 0
                locked_gi.scrape_in_progress = True
                locked_gi.save(update_fields=[
                    'ig_handle', 'tiktok_handle', 'x_handle',
                    'last_fetch_error', 'consecutive_fetch_failures', 'scrape_in_progress',
                ])
                Influencer.objects.filter(global_influencer=locked_gi).update(
                    ig_handle=locked_gi.ig_handle,
                    tiktok_handle=locked_gi.tiktok_handle,
                    x_handle=locked_gi.x_handle,
                    last_fetch_error=None,
                    consecutive_fetch_failures=0,
                )
                from tasks.influencer_tasks import refresh_global_influencer_task
                transaction.on_commit(lambda gid=locked_gi.id: refresh_global_influencer_task.delay(gid))

        locked_gi.refresh_from_db()
        serializer = GlobalInfluencerDetailSerializer(
            locked_gi, context=_catalog_serializer_context(request, workspace_id)
        )
        return Response(serializer.data)

    @action(detail=False, methods=['post'], url_path=r'global/(?P<global_id>\d+)/refresh')
    def global_refresh(self, request, global_id=None):
        """Trigger a credit-gated background refresh for any creator in the global catalog."""
        from django.db import transaction
        from django.utils import timezone
        from apps.accounts.models import Workspace
        from apps.billing.models import CreditLedger
        from apps.billing.services.enforcement import (
            build_insufficient_credits_response,
            calculate_profile_pull_credits,
            check_and_deduct_for_workspace,
            make_ledger_ref,
            user_can_access_workspace,
        )
        from apps.influencers.models import GlobalInfluencer

        workspace_id = request.data.get('workspace_id') or request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        workspace = Workspace.objects.filter(id=workspace_id).first() if workspace_id else None
        if workspace is None or not user_can_access_workspace(request.user, workspace):
            return Response(
                {'detail': 'Admin workspace permission is required to refresh creators.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            target = GlobalInfluencer.objects.select_for_update().filter(pk=global_id).first()
            if not target:
                return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)
            if target.scrape_in_progress:
                return Response({'status': 'already_in_progress'})

            required = calculate_profile_pull_credits(target.ig_handle, target.tiktok_handle, target.x_handle)
            ok, available = check_and_deduct_for_workspace(
                workspace=workspace,
                required_credits=required,
                entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                description=f"Manual refresh for global creator {target.display_name}",
                reference=make_ledger_ref('global_refresh', target.id),
            )
            if not ok:
                return build_insufficient_credits_response(
                    required=required,
                    available=available,
                    action='refresh creator profile',
                )

            target.scrape_in_progress = True
            target.last_fetch_attempt_at = timezone.now()
            target.consecutive_fetch_failures = 0
            target.save(update_fields=['scrape_in_progress', 'last_fetch_attempt_at', 'consecutive_fetch_failures'])

            from tasks.influencer_tasks import refresh_global_influencer_task
            transaction.on_commit(lambda gid=target.id: refresh_global_influencer_task.delay(gid))

        return Response({'status': 'refresh_started'})

    @action(detail=False, methods=['get'], url_path=r'global/(?P<global_id>\d+)/benchmarks')
    def global_benchmarks(self, request, global_id=None):
        """Return organic benchmark posts for a GlobalInfluencer (credit-gated read)."""
        from django.db.models import Q
        from apps.influencers.models import GlobalInfluencer, UserHiddenOrganicPost

        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        if not GlobalInfluencer.objects.filter(pk=global_id).exists():
            return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)

        hidden_ids = UserHiddenOrganicPost.objects.filter(user=request.user).values_list('organic_post_id', flat=True)
        benchmarks = OrganicBenchmark.objects.filter(
            Q(global_influencer_id=global_id) | Q(influencer__global_influencer_id=global_id)
        ).exclude(id__in=hidden_ids).distinct().order_by(F('post_created_at').desc(nulls_last=True), '-id')
        serializer = OrganicBenchmarkSerializer(benchmarks, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['delete'], url_path=r'global/(?P<global_id>\d+)/benchmarks/(?P<post_id>\d+)')
    def hide_global_benchmark(self, request, global_id=None, post_id=None):
        """Hide an organic benchmark post for the current user only (never deletes globally)."""
        from django.db.models import Q
        from apps.influencers.models import GlobalInfluencer, UserHiddenOrganicPost

        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        if not GlobalInfluencer.objects.filter(pk=global_id).exists():
            return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)

        post = OrganicBenchmark.objects.filter(
            Q(pk=post_id) & (Q(global_influencer_id=global_id) | Q(influencer__global_influencer_id=global_id))
        ).first()
        if not post:
            return Response({'error': 'Organic post not found for this creator.'}, status=status.HTTP_404_NOT_FOUND)

        UserHiddenOrganicPost.objects.get_or_create(user=request.user, organic_post=post)
        return Response({'status': 'hidden', 'id': post.id}, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path=r'global/(?P<global_id>\d+)/centi_history')
    def global_centi_history(self, request, global_id=None):
        """Return score history for a GlobalInfluencer (credit-gated read)."""
        from apps.influencers.models import GlobalInfluencer

        workspace_id = request.query_params.get('workspace_id') or request.headers.get('X-Workspace-ID')
        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        gi = GlobalInfluencer.objects.filter(pk=global_id).first()
        if not gi:
            return Response({'error': 'Creator not found in global catalog.'}, status=status.HTTP_404_NOT_FOUND)

        history = CentiScoreHistory.objects.filter(
            influencer__global_influencer_id=global_id
        ).order_by('calculated_at')

        data = [
            {
                'score': h.score,
                'calculated_at': h.calculated_at,
                'components': h.components,
            }
            for h in history
        ]
        if not data and gi.last_scraped_at:
            data = [{
                'score': gi.senti_score,
                'calculated_at': gi.last_scraped_at,
                'components': None,
            }]
        return Response(data)

    @action(detail=False, methods=['get'], url_path=r'global/(?P<global_id>\d+)/avatar', permission_classes=[permissions.AllowAny])
    def global_avatar(self, request, global_id=None):
        """Proxy avatar safely by GlobalInfluencer ID."""
        from apps.influencers.models import GlobalInfluencer
        gi = GlobalInfluencer.objects.filter(pk=global_id).first()
        if not gi:
            return _serve_avatar_proxy('Creator', None)
        return _serve_avatar_proxy(gi.display_name, gi.avatar_url)

    @action(detail=False, methods=['post'], url_path='add-from-catalog')
    def add_from_catalog(self, request):
        """
        Add an existing influencer from the Global Catalog to the user's workspace.
        Enforces configured staleness logic:
        - Serves cached data immediately so user never waits.
        - If data is older than configured threshold, dispatches background refresh task
          and returns staleness metadata for UI toast notification.
        """
        from apps.accounts.models import Workspace
        from apps.billing.services.enforcement import user_can_access_workspace
        from apps.influencers.models import GlobalInfluencer, WorkspaceInfluencer
        from apps.influencers.serializers import AddFromCatalogSerializer

        serializer = AddFromCatalogSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        global_id = serializer.validated_data['global_influencer_id']
        workspace_id = serializer.validated_data['workspace_id']

        workspace = Workspace.objects.filter(id=workspace_id).first()
        if workspace is None:
            return Response({"error": "Workspace not found."}, status=status.HTTP_404_NOT_FOUND)
        if not user_can_access_workspace(request.user, workspace):
            return Response(
                {"detail": "You do not have admin permission for this workspace."},
                status=status.HTTP_403_FORBIDDEN,
            )

        gate_err = _check_global_catalog_access(request, workspace_id)
        if gate_err is not None:
            return gate_err

        global_inf = GlobalInfluencer.objects.filter(id=global_id).first()
        if not global_inf:
            return Response({"error": "Influencer not found in global catalog."}, status=status.HTTP_404_NOT_FOUND)

        from apps.influencers.utils import link_global_influencer_to_workspace
        influencer = link_global_influencer_to_workspace(workspace, global_inf)

        # Freshness check against dynamic threshold under lock
        is_stale, age_display, refresh_queued, stale_message = _maybe_queue_stale_refresh(
            global_inf, workspace
        )

        resp_serializer = InfluencerSerializer(influencer, context={'request': request})
        return Response({
            "message": "Influencer successfully added from database.",
            "data_freshness": global_inf.data_freshness,
            "is_stale": is_stale,
            "age_display": age_display,
            "refresh_queued": refresh_queued,
            "stale_message": stale_message,
            "influencer": resp_serializer.data,
        }, status=status.HTTP_200_OK)

    def perform_update(self, serializer):
        from django.db import transaction
        from apps.billing.models import CreditLedger
        from apps.billing.services.enforcement import (
            InsufficientCreditsAPIException,
            calculate_profile_pull_credits,
            check_and_deduct_for_workspace,
            make_ledger_ref,
        )
        from apps.influencers.utils import sanitize_social_handle

        old_instance = self.get_object()
        old_handles = (
            sanitize_social_handle(old_instance.ig_handle or ''),
            sanitize_social_handle(old_instance.tiktok_handle or ''),
            sanitize_social_handle(old_instance.x_handle or ''),
        )
        vdata = serializer.validated_data
        candidate_handles = (
            sanitize_social_handle(vdata.get('ig_handle', old_instance.ig_handle) or ''),
            sanitize_social_handle(vdata.get('tiktok_handle', old_instance.tiktok_handle) or ''),
            sanitize_social_handle(vdata.get('x_handle', old_instance.x_handle) or ''),
        )
        with transaction.atomic():
            if old_handles != candidate_handles:
                required = calculate_profile_pull_credits(*candidate_handles)
                ok, available = check_and_deduct_for_workspace(
                    workspace=old_instance.workspace,
                    required_credits=required,
                    entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                    description=f"Handle update pull for {old_instance.display_name}",
                    reference=make_ledger_ref('inf_update', old_instance.id),
                )
                if not ok:
                    raise InsufficientCreditsAPIException(
                        required=required,
                        available=available,
                        action='update and re-fetch influencer profile',
                    )

            instance = serializer.save()
            # Ensure clean handles on update
            instance.clean_handles()
            instance.last_fetch_error = None
            instance.consecutive_fetch_failures = 0
            instance.save(update_fields=['ig_handle', 'tiktok_handle', 'x_handle', 'last_fetch_error', 'consecutive_fetch_failures'])

            new_handles = (instance.ig_handle or '', instance.tiktok_handle or '', instance.x_handle or '')

            if old_handles != new_handles:
                if instance.global_influencer_id:
                    gi = instance.global_influencer
                    gi.last_fetch_error = None
                    gi.consecutive_fetch_failures = 0
                    gi.save(update_fields=['last_fetch_error', 'consecutive_fetch_failures'])
                    from tasks.influencer_tasks import refresh_global_influencer_task
                    transaction.on_commit(lambda gid=instance.global_influencer_id: refresh_global_influencer_task.delay(gid))
                else:
                    from tasks.fetch_tasks import fetch_influencer_profile_task
                    transaction.on_commit(lambda iid=instance.id: fetch_influencer_profile_task.delay(iid))

    @action(detail=True, methods=['post'])
    def refresh(self, request, pk=None):
        from django.db import transaction
        from django.utils import timezone
        from apps.billing.models import CreditLedger
        from apps.billing.services.enforcement import (
            build_insufficient_credits_response,
            calculate_profile_pull_credits,
            check_and_deduct_for_workspace,
            make_ledger_ref,
        )
        from apps.influencers.models import GlobalInfluencer

        influencer = self.get_object()
        with transaction.atomic():
            if influencer.global_influencer_id:
                target = GlobalInfluencer.objects.select_for_update().get(pk=influencer.global_influencer_id)
                if target.scrape_in_progress:
                    return Response({'status': 'already_in_progress'})
            else:
                target = influencer

            required = calculate_profile_pull_credits(target.ig_handle, target.tiktok_handle, target.x_handle)
            ok, available = check_and_deduct_for_workspace(
                workspace=influencer.workspace,
                required_credits=required,
                entry_type=CreditLedger.EntryType.INFLUENCER_PULL,
                description=f"Manual refresh for {influencer.display_name}",
                reference=make_ledger_ref('inf_refresh', influencer.id),
            )
            if not ok:
                return build_insufficient_credits_response(
                    required=required,
                    available=available,
                    action='refresh influencer profile',
                )

            if influencer.global_influencer_id:
                target.scrape_in_progress = True
                target.save(update_fields=['scrape_in_progress'])

            influencer.last_fetch_attempt_at = timezone.now()
            influencer.consecutive_fetch_failures = 0
            influencer.save(update_fields=['last_fetch_attempt_at', 'consecutive_fetch_failures'])

            if influencer.global_influencer_id:
                from tasks.influencer_tasks import refresh_global_influencer_task
                transaction.on_commit(lambda gid=influencer.global_influencer_id: refresh_global_influencer_task.delay(gid))
            else:
                from tasks.fetch_tasks import fetch_influencer_profile_task
                transaction.on_commit(lambda iid=influencer.id: fetch_influencer_profile_task.delay(iid))

        return Response({'status': 'refresh_started'})

    @action(detail=True, methods=['get'], permission_classes=[permissions.AllowAny])
    def avatar(self, request, pk=None):
        influencer = Influencer.objects.select_related('global_influencer').filter(pk=pk).first()
        if not influencer:
            return _serve_avatar_proxy('Creator', None)
        avatar_url = None
        if influencer.global_influencer and influencer.global_influencer.avatar_url:
            avatar_url = influencer.global_influencer.avatar_url
        if not avatar_url:
            avatar_url = influencer.avatar_url
        return _serve_avatar_proxy(influencer.display_name, avatar_url)



    @action(detail=True, methods=['get'])
    def benchmarks(self, request, pk=None):
        from apps.influencers.models import UserHiddenOrganicPost
        influencer = self.get_object()
        hidden_ids = UserHiddenOrganicPost.objects.filter(user=request.user).values_list('organic_post_id', flat=True)
        benchmarks = OrganicBenchmark.objects.filter(
            Q(influencer=influencer) |
            (Q(global_influencer=influencer.global_influencer) if influencer.global_influencer else Q())
        ).exclude(id__in=hidden_ids).distinct().order_by(F('post_created_at').desc(nulls_last=True), '-id')
        serializer = OrganicBenchmarkSerializer(benchmarks, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['delete'], url_path=r'benchmarks/(?P<post_id>\d+)')
    def hide_benchmark(self, request, pk=None, post_id=None):
        """Hide an organic benchmark post for the current user only (never deletes globally)."""
        from apps.influencers.models import UserHiddenOrganicPost
        influencer = self.get_object()
        post = OrganicBenchmark.objects.filter(
            Q(pk=post_id) & (
                Q(influencer=influencer) |
                (Q(global_influencer=influencer.global_influencer) if influencer.global_influencer else Q())
            )
        ).first()
        if not post:
            return Response({'error': 'Organic post not found for this creator.'}, status=status.HTTP_404_NOT_FOUND)

        UserHiddenOrganicPost.objects.get_or_create(user=request.user, organic_post=post)
        return Response({'status': 'hidden', 'id': post.id}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'])
    def centi_history(self, request, pk=None):
        influencer = self.get_object()
        from django.db.models import Q
        history = CentiScoreHistory.objects.filter(
            Q(influencer=influencer) |
            (Q(influencer__global_influencer=influencer.global_influencer) if influencer.global_influencer else Q())
        ).order_by('calculated_at')
        
        data = [
            {
                'score': h.score,
                'calculated_at': h.calculated_at,
                'components': h.components
            } for h in history
        ]
        return Response(data)

    @action(detail=True, methods=['get'])
    def authenticity_history(self, request, pk=None):
        influencer = self.get_object()
        from apps.billing.services.enforcement import has_enterprise_plan
        if not has_enterprise_plan(request=request, workspace=getattr(influencer, 'workspace', None)):
            return Response(
                {
                    'code': 'ENTERPRISE_PLAN_REQUIRED',
                    'detail': 'Audience authenticity audits are available exclusively on the Enterprise plan.',
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        from apps.scoring.models import AuthenticityScoreHistory
        history = AuthenticityScoreHistory.objects.filter(influencer=influencer).order_by('calculated_at')
        data = [
            {
                'overall_score': h.overall_score,
                'confidence': h.confidence,
                'platform_scores': h.platform_scores,
                'signal_breakdown': h.signal_breakdown,
                'risk_flags': h.risk_flags,
                'calculated_at': h.calculated_at,
            } for h in history
        ]
        return Response(data)

    @action(detail=False, methods=['get', 'post'], url_path='workspace-settings')
    def workspace_settings(self, request):
        from apps.accounts.models import Workspace
        from apps.billing.services.enforcement import user_can_access_workspace

        workspace_id = request.query_params.get('workspace_id') or request.data.get('workspace_id') or request.headers.get('X-Workspace-ID')
        if not workspace_id:
            return Response({'error': 'workspace_id required'}, status=400)
        workspace = Workspace.objects.filter(pk=workspace_id).first()
        if not workspace:
            return Response({'error': 'Workspace not found'}, status=404)
        if not user_can_access_workspace(request.user, workspace):
            return Response({'detail': 'You do not have admin permission for this workspace.'}, status=403)
        
        from apps.billing.services.enforcement import has_enterprise_plan
        enterprise_enabled = has_enterprise_plan(request=request, workspace=workspace)

        if request.method == 'POST':
            show = request.data.get('show_authenticity_scores')
            if show is not None:
                if bool(show) and not enterprise_enabled:
                    return Response(
                        {
                            'code': 'ENTERPRISE_PLAN_REQUIRED',
                            'detail': 'Audience authenticity audits are available exclusively on the Enterprise plan.',
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )
                workspace.show_authenticity_scores = bool(show)
                workspace.save(update_fields=['show_authenticity_scores'])
        
        return Response({
            'show_authenticity_scores': workspace.show_authenticity_scores if enterprise_enabled else False,
            'has_enterprise_authenticity': enterprise_enabled,
        })


class SystemAnalyticsViewSet(viewsets.ViewSet):
    permission_classes = (permissions.IsAuthenticated,)

    def list(self, request):
        from django.db.models import Q, Sum
        from datetime import timedelta
        from django.utils import timezone
        from django.conf import settings
        from apps.influencers.models import FetchJob, Influencer
        from apps.campaigns.models import TrackedPost
        from apps.accounts.models import Workspace

        is_admin = bool(getattr(request.user, 'is_platform_admin', False) or request.user.is_superuser)
        user_inf_qs = Influencer.objects.all() if is_admin else Influencer.objects.filter(
            Q(workspace__owner=request.user) | Q(workspace__memberships__user=request.user)
        ).distinct()
        user_post_qs = TrackedPost.objects.all() if is_admin else TrackedPost.objects.filter(
            Q(campaign_inf__campaign__workspace__owner=request.user)
            | Q(campaign_inf__campaign__workspace__memberships__user=request.user)
        ).distinct()

        now = timezone.now()
        cutoff_24h = now - timedelta(hours=24)

        inf_ids = list(user_inf_qs.values_list('id', flat=True))
        post_ids = list(user_post_qs.values_list('id', flat=True))
        scoped_jobs = FetchJob.objects.all() if is_admin else FetchJob.objects.filter(
            (Q(entity_type='INFLUENCER') & Q(entity_id__in=inf_ids))
            | (Q(entity_type='POST') & Q(entity_id__in=post_ids))
        )

        # 1. Budget Stats
        cap = float(getattr(settings, 'DAILY_CREDIT_BUDGET_CAP', 50.00))
        total_used = scoped_jobs.filter(
            created_at__gte=cutoff_24h
        ).aggregate(total=Sum('cost_credits'))['total'] or 0.0

        budget_pct = round((float(total_used) / cap) * 100, 2) if cap > 0 else 0.0

        # 2. Scraper logs (recent jobs)
        recent_jobs = scoped_jobs.order_by('-created_at')[:50]
        jobs_list = []
        for job in recent_jobs:
            entity_name = "Unknown"
            if job.entity_type == 'INFLUENCER':
                inf = user_inf_qs.filter(pk=job.entity_id).first()
                if inf:
                    entity_name = f"Creator: {inf.display_name}"
            elif job.entity_type == 'POST':
                post = user_post_qs.filter(pk=job.entity_id).first()
                if post:
                    entity_name = f"Post: {post.campaign_inf.influencer.display_name} ({post.campaign_inf.campaign.name})"

            jobs_list.append({
                'id': job.id,
                'entity_type': job.entity_type,
                'entity_name': entity_name,
                'provider': job.provider,
                'status': job.status,
                'cost_credits': float(job.cost_credits),
                'error_message': job.error_message,
                'created_at': job.created_at.isoformat() if job.created_at else None,
                'completed_at': job.completed_at.isoformat() if job.completed_at else None,
            })

        # 3. Active schedules (monitoring posts)
        monitoring_posts = user_post_qs.filter(
            status=TrackedPost.Statuses.MONITORING
        ).order_by('next_poll_at')[:50]

        schedules_list = []
        for post in monitoring_posts:
            platform = 'Unknown'
            if 'instagram.com' in post.post_url:
                platform = 'Instagram'
            elif 'tiktok.com' in post.post_url:
                platform = 'TikTok'
            elif 'x.com' in post.post_url or 'twitter.com' in post.post_url:
                platform = 'Twitter/X'

            schedules_list.append({
                'id': post.id,
                'creator': post.campaign_inf.influencer.display_name,
                'campaign': post.campaign_inf.campaign.name,
                'platform': platform,
                'post_url': post.post_url,
                'last_fetched_at': post.last_fetched_at.isoformat() if post.last_fetched_at else None,
                'next_poll_at': post.next_poll_at.isoformat() if post.next_poll_at else None,
            })

        # 4. Overall stats
        overall_stats = {
            'total_influencers': user_inf_qs.count(),
            'total_monitoring_posts': user_post_qs.filter(status=TrackedPost.Statuses.MONITORING).count(),
            'total_completed_jobs': scoped_jobs.filter(status='DONE').count(),
            'total_failed_jobs': scoped_jobs.filter(status='FAIL').count(),
        }

        return Response({
            'budget_cap': cap,
            'budget_used_24h': float(total_used),
            'budget_pct': budget_pct,
            'overall_stats': overall_stats,
            'jobs_logs': jobs_list,
            'active_schedules': schedules_list
        })
