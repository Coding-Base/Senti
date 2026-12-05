# Poll Settings — Admin Page & Per-Campaign Credit Deduction Plan

## 0. Codebase Audit Summary

### What Currently Exists

#### Backend
- **`Workspace` model** (`apps/accounts/models.py`): stores T1/T2/T3 max age and interval hours (`t1_max_age_hours`, `t1_interval_hours`, etc.). Defaults: T1 max=24h, T1 interval=2h; T2 max=72h, T2 interval=6h; T3 max=168h, T3 interval=24h.
- **`polling_scheduler.py`** (`apps/campaigns/services/`): `get_workspace_polling_tiers()`, `get_polling_tier_for_post()`, `update_post_polling_schedule()`, `recalculate_workspace_polling_schedules()` — reads from workspace fields.
- **`fetch_tasks.py`** (`tasks/`): `fetch_tracked_post_metrics_task(tracked_post_id, charge_credits=True)` — deducts **1 credit per poll** per post via `check_and_deduct_for_workspace()`; **refunds on failure**. `poll_active_posts_scheduled()` — Celery Beat cron runs every **1 hour**, finds all MONITORING posts with `next_poll_at <= now` and dispatches per-post tasks.
- **`TrackedPost` model** (`apps/campaigns/models.py`): `polling_tier` (T1/T2/T3/T4), `next_poll_at`, `status` (MONITORING/PAUSED/ARCHIVED/ERROR).
- **`AdminAuditLog`, `SystemConfig`** (`apps/admin_panel/models.py`): `SystemConfig` is a free-form key/value runtime variable store for super admins.
- **`PollingQueueView`** (`apps/admin_panel/views.py`): read-only admin view at `/api/v1/admin/system/polling-queue/` — lists MONITORING posts with tier, next_poll_at etc. RBAC: `RequireDeveloperOrAbove`.
- **`AdminWorkspaceViewSet`**: reads/writes workspace fields including tier intervals via `AdminWorkspaceSerializer`.
- **Celery Beat**: `poll-active-posts-by-user-schedule` runs `poll_active_posts_scheduled` every 1 hour.

#### Frontend — User Dashboard
- **`/settings` page** (`(dashboard)/settings/page.tsx`): "Campaign Tracking" tab renders T1/T2/T3 max age and interval inputs that PATCH `/api/v1/auth/workspaces/{id}/` → triggers `recalculate_workspace_polling_schedules` in `WorkspaceViewSet.perform_update`.
- **`Workspace` type** (`lib/types.ts`): all 6 tier fields present.

#### Frontend — Admin
- **`AdminSidebar`**: "Polling Schedules" link at `/admin/system/polling` under DEVELOPER TOOLS section.
- **`/admin/system/polling/page.tsx`**: polling queue viewer (read-only, shows MONITORING posts and their next_poll_at). Uses raw `useState`+`useEffect` (not TanStack Query).
- **No dedicated Admin Polling Settings page exists yet.**

---

### What Needs to be Built

| Gap | Detail |
|-----|--------|
| **Admin Polling Settings Page** | A new page at `/admin/system/polling/settings` where platform admins can set **global default** poll intervals (T1/T2/T3) that apply as platform-wide fallbacks for all workspaces. |
| **Platform-Default Polling Model** | A `PlatformPollingDefaults` model (or use `SystemConfig`) to store platform-wide fallback poll settings that workspace settings override. |
| **Admin API endpoint** | `GET/PATCH /api/v1/admin/system/polling-defaults/` for reading and updating global defaults. |
| **Backend fallback chain** | `polling_scheduler.py`: when a workspace does not override a tier, fall back to platform defaults from DB (not hardcoded constants). |
| **Settings page removal of "Campaign Tracking" tab** | Move the tier settings out of the workspace `/settings` page and into a dedicated page within the admin portal; workspace-level overrides remain but accessible differently (or keep them and add admin global defaults layer). **Re-read requirement**: The user says "move the schedule polling settings and give it a new page on the **admin** page". This means the WORKSPACE-level Campaign Tracking tab should be REMOVED from the user `/settings` page and the settings should be managed from the admin dashboard. The admin can set global defaults. |
| **Active-campaign-specific poll interval** | The requirement says "polls for an active campaign post should be every 2 hours default". Currently T1=2h default is correct, but active campaigns should maintain at least a 2h minimum polling regardless of tier decay. Need a dedicated `active_campaign_poll_interval` setting. |
| **Credit deduction per poll per post** | Already implemented: 1 credit per `fetch_tracked_post_metrics_task` call. This is confirmed and working. |
| **Admin page sidebar link update** | The existing "Polling Schedules" link should either be renamed or a new sub-nav item added for settings. |

---

## 1. Phase Breakdown

---

### Phase 1 — Backend: Platform Polling Defaults Model & API
**Branch target**: `feat/phase-1-admin-polling-defaults`

**Goal**: Create a backend `PlatformPollingDefaults` singleton model, an admin API endpoint, update `polling_scheduler.py` to read from it, and wire the existing `PollingQueueView` to show credit cost context.

**Files Changed**:
1. `apps/admin_panel/models.py` — add `PlatformPollingDefaults` singleton model with fields:
   - `active_campaign_poll_interval_hours` (IntegerField, default=2) — the per-active-campaign T1 default
   - `t1_max_age_hours` (default=24), `t1_interval_hours` (default=2)
   - `t2_max_age_hours` (default=72), `t2_interval_hours` (default=6)
   - `t3_max_age_hours` (default=168), `t3_interval_hours` (default=24)
   - `updated_by` (FK User), `updated_at` (auto)
   - Singleton via `save()` override (always pk=1)
2. `apps/admin_panel/migrations/` — new migration for `PlatformPollingDefaults`
3. `apps/admin_panel/serializers.py` — `PlatformPollingDefaultsSerializer`
4. `apps/admin_panel/views.py` — `PlatformPollingDefaultsView` (GET/PATCH, `RequireSuperAdmin`)
5. `apps/admin_panel/urls.py` — `path('system/polling-defaults/', ...)` 
6. `apps/campaigns/services/polling_scheduler.py` — refactor `get_workspace_polling_tiers()` and `get_polling_tier_for_post()` to call a `get_platform_defaults()` helper that lazy-loads the singleton, using workspace fields only when they differ from defaults. Also add `get_active_campaign_poll_interval()`.
7. `tasks/fetch_tasks.py` — `update_post_polling_schedule` call in `poll_active_posts_scheduled`: for ACTIVE campaign posts, enforce the platform `active_campaign_poll_interval_hours` as a minimum floor.
8. `apps/admin_panel/tests.py` — tests for the new model and API endpoint.

---

### Phase 2 — Frontend Admin: Polling Settings Page
**Branch target**: `feat/phase-2-admin-polling-settings-ui`

**Goal**: Build a new `/admin/system/polling/settings` page with a form to edit global polling defaults. Add sidebar navigation. Convert existing polling queue page to TanStack Query. Add credit cost context (cost-per-poll callout).

**Files Changed**:
1. `frontend/src/app/admin/system/polling/settings/page.tsx` — new page:
   - Fetches `GET /api/v1/admin/polling-defaults/`
   - Form for all 7 fields (active_campaign_poll_interval + 3 tiers × max_age + interval)
   - PATCH on save with toast feedback
   - Shows credit deduction context: "Each poll of an active post costs **1 credit**"
   - Role gate: only SUPER_ADMIN can save (others see read-only)
   - TanStack Query (`useQuery` + `useMutation`)
2. `frontend/src/app/admin/system/polling/page.tsx` — refactor to TanStack Query (`useQuery`), remove `useState`+`useEffect` data fetching anti-pattern
3. `frontend/src/hooks/queries/useAdminPolling.ts` — TanStack Query hooks for polling queue and polling defaults
4. `frontend/src/hooks/mutations/useAdminPollingMutations.ts` — mutation for updating polling defaults
5. `frontend/src/lib/queryKeys.ts` — add `pollingDefaults` and `pollingQueue` keys under `admin`
6. `frontend/src/components/admin/AdminSidebar.tsx` — add "Polling Settings" sub-link at `/admin/system/polling/settings` under DEVELOPER TOOLS

---

### Phase 3 — Frontend User: Remove Campaign Tracking Tab from /settings
**Branch target**: `feat/phase-3-remove-user-tracking-settings`

**Goal**: Remove the "Campaign Tracking" tab from the workspace `/settings` page. The tier settings are now admin-only via the admin portal. Update descriptions to reflect admin-managed defaults.

**Files Changed**:
1. `frontend/src/app/(dashboard)/settings/page.tsx`:
   - Remove `'tracking'` from the tab union type
   - Remove `tracking` tab button from sidebar
   - Remove Campaign Tracking tab content panel (Tier 1/2/3 inputs + Save button)
   - Remove all T1/T2/T3 state variables and `handleSaveTracking`
   - Add an informational section in "General Settings" tab that says polling intervals are managed by platform admins
2. `frontend/src/lib/types.ts` — keep `Workspace` tier fields (still returned by API for display), no deletion needed
3. `backend/apps/accounts/serializers.py` — make tier fields **read-only** in `WorkspaceSerializer` so users can no longer patch them directly (admin can still set via admin panel API)
4. `backend/apps/accounts/views.py` — guard `WorkspaceViewSet.perform_update`: strip polling tier fields from request data before save (double-protection)

> **Note**: Workspace-level tier fields remain in the DB and backend but are no longer user-editable from the UI. The polling_scheduler still checks them first (for per-workspace overrides if ever re-enabled by admin), falling back to platform defaults.

---

## 2. Review Protocol (after each phase)

After each phase, 3 subagents review the diff from 3 perspectives:

1. **Security & Correctness Agent** — RBAC correctness, credit deduction atomicity, race conditions, missing auth guards, SQL injection risk, N+1 queries.
2. **UX & Frontend Quality Agent** — TanStack Query best practices, TypeScript strictness (`tsc --noEmit`), loading/error states, accessibility, design consistency.
3. **Architecture & Test Coverage Agent** — schema design, service layering, test coverage gaps, migration correctness, backward compat.

Findings are consolidated, issues fixed inline, then we proceed to the next phase.

---

## 3. Credit Deduction Verification (Existing — Confirmed Working)

```
poll_active_posts_scheduled()
  └─ for each MONITORING post with next_poll_at <= now:
      └─ wallet.has_sufficient_credits(owner, 1)? 
          NO  → pause_post_for_insufficient_credits(post)
          YES → fetch_tracked_post_metrics_task.delay(post.id)
                   └─ check_and_deduct_for_workspace(workspace, 1, CAMPAIGN_POLL)
                        OK  → fetch → update_post_polling_schedule → next_poll_at = now + tier_interval
                        FAIL→ pause_post_for_insufficient_credits(post)
                   On exception → wallet.add_credits(owner, 1, REFUND)
```

Each campaign can have N posts → N credits deducted per poll cycle. This is correct and already enforced.
