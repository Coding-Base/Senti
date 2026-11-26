# Implementation Plan: Authentication, Workspace & Shell Layer Migration (Phase 2)

This plan outlines the numbered task groups for executing **Phase 2** of the TanStack Query migration as specified in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md) and [requirements.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/2026-11-26-auth-workspace-shell-migration/requirements.md).

---

## Task Group 1: Custom Query & Mutation Hooks

### 1.1 Implement `src/hooks/queries/useAuth.ts`
- `useCurrentUser()`:
  - Query Key: `queryKeys.auth.me`
  - Query Fn: `api.get<User>('/auth/me/', { signal })`
  - Enabled when `isHydrated && Boolean(token)`
  - Stale Time: 5 minutes, GC Time: 30 minutes
- `useUserWorkspaces()`:
  - Query Key: `queryKeys.workspaces.all`
  - Query Fn: `api.get<Workspace[]>('/auth/workspaces/', { signal })`
  - Enabled when `isHydrated && Boolean(token)`
  - Stale Time: 5 minutes
- `useWorkspaceBrands(workspaceId: number | undefined | null)`:
  - Query Key: `queryKeys.workspaces.brands(workspaceId || 0)`
  - Query Fn: `api.get<Brand[]>('/auth/brands/', { params: { workspace_id: workspaceId! }, signal })`
  - Enabled when `Boolean(token) && Boolean(workspaceId)`
  - Stale Time: 2 minutes
- `useInviteDetails(token: string)`:
  - Query Key: `queryKeys.auth.invite(token)`
  - Query Fn: `api.get('/auth/invitations/accept/', { params: { token }, signal })`
  - Enabled when `Boolean(token)`

### 1.2 Implement `src/hooks/queries/useNotifications.ts`
- `useNotifications(enabled = true)`:
  - Query Key: `queryKeys.notifications.all`
  - Query Fn: `api.get<NotificationsResponse>('/notifications/', { signal })`
  - Enabled when `isHydrated && Boolean(token) && enabled`
  - Polling: `refetchInterval: (query) => (query.state.error ? 60000 : 30000)` (resilient backoff)
  - `refetchIntervalInBackground: false`
  - `meta: { suppressGlobalError: true }`
- `useDebouncedGlobalSearch(searchTerm: string, workspaceId?: number | null)`:
  - 300ms debounce on `searchTerm`.
  - Query Key: `['global-search', { query: cleanQuery, workspaceId }]`
  - Enabled when `cleanQuery.length >= 2`
  - Executes parallel `api.get('/campaigns/')` and `api.get('/influencers/')` returning aggregated `SearchResultItem[]`.
  - Exposes `isSearching` covering both debouncing and background query fetching.

### 1.3 Implement `src/hooks/mutations/useAuthMutations.ts`
- `useLogin()`:
  - Mutation Fn: `(creds) => api.post<{ access: string; refresh: string }>('/auth/token/', creds)`
  - On Success: sets token in Zustand/localStorage, invalidates `queryKeys.auth.me` and `queryKeys.workspaces.all`.
- `useRegister()`:
  - Mutation Fn: `(payload) => api.post<RegisterResponse>('/auth/register/', payload)`
  - On Success: returns user info for redirection to `/login`.
- `useAcceptInvite()`:
  - Mutation Fn: `(data) => api.post<AcceptInviteResponse>('/auth/invitations/accept/', data)`
  - On Success: sets token and active workspace ID, invalidates auth queries.
- `useMarkNotificationRead()`:
  - Mutation Fn: `(payload: { id?: string; all_ids?: string[] } | string) => api.post('/notifications/', body)`
  - Optimistic Update: immediately marks targeted notification(s) as `read` in query cache.
  - On Settled: invalidates `queryKeys.notifications.all`.

---

## Task Group 2: Zustand Store Refactoring & Backward Compatibility Bridge

### 2.1 Refactor `src/stores/authStore.ts`
- Implement SSR hydration lifecycle: `isHydrated: false`, `initSession()`.
- Token management strictly uses `localStorage.getItem('access_token')`.
- Remove imperative network fetching methods (`fetchUserAndWorkspaces`, `api.get('/auth/me/')`).
- Retain backward-compatible bridge: `user`, `workspaces`, `activeWorkspace`, `syncServerState`, `switchWorkspace`, `createWorkspace`.
- `switchWorkspace(newId)` updates active workspace, clears `active_brand_id`, and invalidates workspace-scoped queries.
- `logout()` executes `getQueryClient().clear()`, clears `access_token` and workspace IDs from `localStorage`, and resets store state.

### 2.2 Refactor `src/stores/workspaceStore.ts`
- Remove imperative `fetchBrands()` network call.
- Retain client-only selection state: `activeBrandId`, `activeBrand`, `brands`, `setBrandsData`, `setActiveBrandId`.

---

## Task Group 3: Shell & Navigation Migration

### 3.1 Refactor `src/app/(dashboard)/layout.tsx`
- Initial mount calls `initSession()` and `initSidebar()`.
- Declaratively calls `useCurrentUser()` and `useUserWorkspaces()`.
- Syncs resolved user & workspaces to Zustand bridge via `syncServerState(user, workspaces)`.
- Calls `useWorkspaceBrands(activeWorkspaceId)` and syncs brands via `setBrandsData(brands)`.
- Post-hydration auth guard: `if (isHydrated && !token) router.replace('/login')`.
- Renders `<Loader2>` loading shell while session is resolving; mounts `{children}` only when active workspace is established.

### 3.2 Refactor `src/components/layout/DashboardTopBar.tsx`
- Replace `setInterval` polling with declarative `useNotifications()`.
- Replace manual search `useEffect` with `useDebouncedGlobalSearch()`.
- Replace direct `api.post('/notifications/')` with `useMarkNotificationRead()` mutation.

---

## Task Group 4: Auth Flow & Onboarding Forms

### 4.1 Migrate `src/app/(auth)/login/page.tsx`
- Replace direct `api.post('/auth/token/')` in form submit handler with `useLogin()` mutation.
- Use `isPending` state for button loading spinner and disabled state.
- On success, redirect to `/dashboard`.

### 4.2 Migrate `src/app/(auth)/register/page.tsx`
- Replace direct `api.post('/auth/register/')` with `useRegister()` mutation.
- On success, display success toast and redirect to `/login`.

### 4.3 Migrate `src/app/(auth)/invite/accept/page.tsx`
- Replace imperative effects with `useInviteDetails(token)` query and `useAcceptInvite()` mutation.
- Redirect to `/dashboard` upon successful invite acceptance.

---

## Task Group 5: Validation & Quality Certification
- 5.1 Run TypeScript typecheck (`tsc --noEmit`).
- 5.2 Run ESLint (`npm run lint`).
- 5.3 Run Docker build & verify container HTTP 200 response.
- 5.4 Verify zero data fetching in `useEffect` across all migrated files.

---

## Task Group 6: Tri-Perspective Architecture Review & Hardening
- [x] 6.1 Eliminate 0-workspaces infinite loading trap in `DashboardLayout` and add error fallback card with Retry and Sign Out.
- [x] 6.2 Implement `safeStorage` adapter protecting all localStorage reads/writes against `DOMException` in Private Browsing / SSR.
- [x] 6.3 Eliminate cross-tenant brand leakage window in `switchWorkspace` and `createWorkspace` by purging brand array and stale brand queries.
- [x] 6.4 Prevent query cache corruption in `useDebouncedGlobalSearch` by re-throwing `AbortError` on signal abort and clearing results on short terms.
- [x] 6.5 Cache server QueryClient singleton via `React.cache()` in `QueryProvider.tsx` for request-scoped deduplication.
- [x] 6.6 Clear query cache in `useLogin` to prevent session cross-contamination between users.
- [x] 6.7 Mark notifications read on card click in `DashboardTopBar`, add multi-tab `storage` synchronization, and clean up redirect timers.
