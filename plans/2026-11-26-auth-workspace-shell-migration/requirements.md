# Requirements: Authentication, Workspace & Shell Layer Migration (Phase 2)

## 1. Executive Summary
This document specifies the technical requirements, architectural decisions, and boundaries for **Phase 2: Authentication, Workspace & Shell Layer Migration** as defined in the master migration plan ([plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md)).

Phase 2 replaces legacy imperative data fetching and polling inside `useEffect` with declarative TanStack React Query v5 hooks across authentication, workspace context, and the global shell layout (`DashboardLayout` and `DashboardTopBar`).

---

## 2. Scope & Target Files

### 2.1 Files to Create
1. `src/hooks/queries/useAuth.ts`:
   - `useCurrentUser()`: Queries `GET /auth/me/` (`queryKeys.auth.me`).
   - `useUserWorkspaces()`: Queries `GET /auth/workspaces/` (`queryKeys.workspaces.all`).
   - `useWorkspaceBrands(workspaceId)`: Queries `GET /auth/brands/?workspace_id=${id}` (`queryKeys.workspaces.brands(workspaceId)`).
   - `useInviteDetails(token)`: Queries `GET /auth/invitations/accept/?token=${token}` (`queryKeys.auth.invite(token)`).
2. `src/hooks/queries/useNotifications.ts`:
   - `useNotifications(enabled)`: Queries `GET /notifications/` (`queryKeys.notifications.all`) with `refetchInterval: (query) => (query.state.error ? 60000 : 30000)`, silent error handling, and background polling.
   - `useDebouncedGlobalSearch(query, workspaceId)`: Queries `GET /campaigns/` and `GET /influencers/` when search term is active (debounced by 300ms, query length >= 2).
3. `src/hooks/mutations/useAuthMutations.ts`:
   - `useLogin()`: `POST /auth/token/` mutation. Sets `access_token` in Zustand and localStorage; invalidates auth queries.
   - `useRegister()`: `POST /auth/register/` mutation. Returns user metadata; redirects to `/login`.
   - `useAcceptInvite()`: `POST /auth/invitations/accept/` mutation (plural endpoint). Receives `{ tokens: { access }, active_workspace_id }`.
   - `useMarkNotificationRead()`: `POST /notifications/` mutation accepting `{ id?: string; all_ids?: string[] }` with optimistic cache update.

### 2.2 Files to Refactor
1. `src/stores/authStore.ts`:
   - Remove imperative network fetching methods (`fetchUserAndWorkspaces`, direct `api.get`).
   - Manage SSR hydration-safe lifecycle (`isHydrated`, `initSession`).
   - Retain client session primitives: `token` (`access_token`), `activeWorkspaceId`, `isAuthenticated`.
   - Maintain backward-compatible state bridge (`user`, `workspaces`, `activeWorkspace`, `switchWorkspace`, `createWorkspace`) synchronized from TanStack Query in `DashboardLayout`, preventing breaks in unmigrated pages.
2. `src/stores/workspaceStore.ts`:
   - Remove imperative `fetchBrands()` network call.
   - Maintain client-only selection state: `activeBrandId`, `activeBrand`, `brands`, `setBrandsData`, `setActiveBrandId`.
3. `src/app/(dashboard)/layout.tsx`:
   - Eliminate all `useEffect` hooks performing data fetching.
   - Consume `useCurrentUser()`, `useUserWorkspaces()`, and `useWorkspaceBrands()`.
   - Sync resolved server state into Zustand bridge via `syncServerState(user, workspaces)` and `setBrandsData(brands)`.
   - Hydration-safe auth redirect using `router.replace('/login')`.
4. `src/components/layout/DashboardTopBar.tsx`:
   - Eliminate `useEffect` with `setInterval(30000)` polling `/notifications/`. Consume `useNotifications()`.
   - Eliminate `useEffect` debounced fetch for campaigns and influencers. Consume `useDebouncedGlobalSearch()`.
   - Use `useMarkNotificationRead()` mutation for single and bulk notification dismissal.
5. `src/app/(auth)/login/page.tsx`:
   - Migrate form submission from direct `api.post('/auth/token/')` to `useLogin()` mutation.
6. `src/app/(auth)/register/page.tsx`:
   - Migrate form submission from direct `api.post('/auth/register/')` to `useRegister()` mutation.
7. `src/app/(auth)/invite/accept/page.tsx`:
   - Migrate invite verification and acceptance to `useInviteDetails()` query and `useAcceptInvite()` mutation.
   - Target redirect to `/dashboard` instead of `/`.

---

## 3. Architecture & Design Decisions

### 3.1 Hybrid State Model & Backward Compatibility Bridge
- **Storage Key**: Token is strictly stored in `localStorage` under `access_token` to maintain compatibility with `api.ts`.
- **Zustand owns client primitives**:
  - `token`: String JWT token (`access_token`).
  - `activeWorkspaceId`: Number or null representing user's current workspace selection in `localStorage`.
  - `activeBrandId`: Number or null representing user's current brand filter selection.
  - `isHydrated`: Boolean tracking post-SSR client mounting.
- **TanStack Query owns server state**:
  - User profile object (`GET /auth/me/`).
  - Workspaces list (`GET /auth/workspaces/`).
  - Brands list (`GET /auth/brands/`).
  - Notifications list & unread count (`GET /notifications/`).
  - Global search results across campaigns and creators.
- **Backward Compatibility Bridge**:
  - `DashboardLayout` holds the loading gate (`<Loader2>`) until `useCurrentUser()` and `useUserWorkspaces()` resolve.
  - Upon resolution, `syncServerState(user, workspaces)` hydrates Zustand's `user`, `workspaces`, and `activeWorkspace`.
  - Unmigrated child pages (`dashboard`, `campaigns`, `influencers`, etc.) and `Sidebar.tsx` mount only after hydration, finding populated Zustand state.

### 3.2 Caching & Invalidation Protocol
- **Stale Time**:
  - `auth.me`: 5 minutes (`staleTime: 1000 * 60 * 5`).
  - `workspaces.all`: 5 minutes.
  - `workspaces.brands`: 2 minutes.
  - `notifications.all`: 20 seconds with 30-second polling (`refetchInterval: (q) => (q.state.error ? 60000 : 30000)`).
- **Mutation Invalidation**:
  - `login`: Sets `access_token` in Zustand/localStorage; invalidates `queryKeys.auth.me` and `workspaces.all`.
  - `logout`: Calls `getQueryClient().clear()` to completely purge in-memory cache, clears `localStorage`, and resets stores.
  - `switchWorkspace(newId)`: Sets active workspace, clears `active_brand_id`, and invalidates workspace-scoped queries (`brands`, `campaigns`, `influencers`, `reports`).
  - `markNotificationRead`: Optimistically updates notification query cache, then invalidates `queryKeys.notifications.all`.

### 3.3 Strict Zero useEffect Network Fetching
Under no circumstances may `api.get`, `api.post`, or `fetch()` be called inside any `useEffect` hook in these files. All reads are declarative queries; all writes are mutations triggered by user events.
