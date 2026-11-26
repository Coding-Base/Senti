# Requirements: TanStack React Query Infrastructure Setup

## 1. Context & Background
The Senti platform (`sentimetri/frontend`) currently executes client-side HTTP calls using custom `api` and `adminApi` fetch wrappers. Data fetching across the application is largely triggered inside `useEffect` hooks paired with local `useState` variables for loading and error states. 

As outlined in the overarching migration roadmap ([plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md)), this feature implements **Phase 1: Foundation & Core Infrastructure**. It establishes the core `@tanstack/react-query` v5 architecture upon which subsequent domain migrations (Auth, Dashboard, Campaigns, Influencers, Admin) will be built.

---

## 2. Scope & Objectives

### In Scope
1. **Dependency Pinning & Tree-Shaken DevTools**:
   - Ensure `@tanstack/react-query` is pinned to latest stable v5 (`^5.62.0`).
   - Install `@tanstack/react-query-devtools` as a dev dependency.
   - Lazy-load DevTools via `React.lazy` dynamically imported only in development, guaranteeing **0 KB production bundle impact** and preventing CI/CD build crashes during `npm ci --omit=dev`.
2. **SSR-Safe Client Instance**:
   - Create an SSR-safe singleton `QueryClient` factory tailored for Next.js 16 App Router (React 19) to prevent cross-request cache leakage on the server while preserving client-side cache across page navigations and surviving React 19 Suspense remounts.
3. **Smart Global Defaults & Error Boundaries**:
   - Configure global query cache parameters:
     - `staleTime: 60s`, `gcTime: 5m`, `refetchOnWindowFocus: false`, `refetchOnReconnect: true`.
     - Smart retry function: automatically **aborts retries for HTTP 401, 403, and 404** errors to prevent "thundering herd" authentication loops and redirect storms.
     - Offline fast-fail: set `networkMode: 'always'` for mutations so interactive user actions fail immediately with a toast rather than silently freezing in a paused state.
   - Guard `QueryCache` and `MutationCache` error handlers with `isServer` check to prevent server-side Zustand mutations and React 19 SSR hydration mismatches.
   - Expose an imperative `toast` helper with automatic message debouncing/deduplication to prevent duplicate toasts.
4. **Root Provider Integration**:
   - Implement `QueryProvider.tsx` (`'use client'`) and mount it in the root layout (`src/app/layout.tsx`).
5. **Centralized Query Key Factory**:
   - Author `src/lib/queryKeys.ts` providing strongly typed, hierarchical query keys for all application domains, matching exact Django backend routes:
     - Auth & Session (`me`, `invite`)
     - Workspaces & Brands (`all`, `list`, `detail`, `brands`, `members`)
     - Campaigns (`all`, `list`, `detail`, `analytics`, `comments`, `proposalSummary`, `sentimentComments`, `comparePost`, `report`)
     - Influencers (`all`, `list`, `detail`, `systemAnalytics`)
     - Notifications (`all`, `list(workspaceId)`)
     - Reports (`all`, `list(workspaceId)`, `status(reportId)`)
     - Admin (`overview`, `me`, `notifications`, `auditLogs`, `campaigns`, `pipelineCostsOverview`, `campaignCosts`, `configs`, `influencers`, `systemHealth`, etc.)
6. **Session Termination Cache Purging**:
   - Connect `authStore.logout()` and `adminAuthStore.logout()` to `getQueryClient().clear()` to guarantee zero multi-tenant cache leakage between user sessions.
7. **Infrastructure Smoke Verification**:
   - Implement a lightweight probe hook (`useQueryHealthProbe`) to verify that the query client context is properly accessible throughout the component tree.

### Out of Scope
- Migrating domain-specific pages (e.g. `campaigns/page.tsx`, `useCampaignDetail.ts`, `influencers/page.tsx`). These belong to Phases 2 through 5 of `plans/plan.md`.
- Modifying backend Django API endpoints.

---

## 3. Architecture & Technical Decisions

### 3.1 Caching Configuration
- `staleTime`: **60 seconds** (Queries are fresh for 1 minute; background refetching only occurs after this window).
- `gcTime`: **5 minutes** (Inactive query data remains in cache for 5 minutes before garbage collection).
- `retry`: Custom `shouldRetry` predicate: skips 401, 403, 404; retries network/5xx errors at most once.
- `networkMode`: `'always'` on mutations (ensures instantaneous user feedback when offline).
- `refetchOnWindowFocus`: **false** (Eliminates disruptive background refetches during active form entry).
- `refetchOnReconnect`: **true** (Automatically resynchronizes stale data when network connectivity resumes).

### 3.2 QueryClient App Router Lifecycle
In Next.js App Router:
- On the **server**, `getQueryClient()` always constructs a brand-new `QueryClient` per request.
- On the **browser**, `getQueryClient()` reuses a module-scoped singleton `browserQueryClient` so cache state persists across route transitions and survives React 19 Suspense resets.

### 3.3 DevTools Dynamic Loading
`ReactQueryDevtools` is loaded dynamically with `React.lazy` and `React.Suspense` strictly in `development`:
```tsx
const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? React.lazy(() =>
        import('@tanstack/react-query-devtools').then((mod) => ({
          default: mod.ReactQueryDevtools,
        }))
      )
    : () => null;
```

---

## 4. Risks & Mitigations
| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **DevTools CI Build Crash**: `@tanstack/react-query-devtools` in `devDependencies` fails `npm ci --omit=dev` | Critical | Use `React.lazy` dynamic import; no static ESM import in bundle. |
| **SSR Hydration Mismatch**: Global error handler executing on server mutates Zustand toast state | High | Guard cache error handlers with `if (isServer) return;`. |
| **401 Thundering Herd**: Stale tokens trigger 4+ parallel 401 queries, causing redirect and toast storm | High | Abort retries for HTTP 401/403/404; suppress toasts on session expired. |
| **Session Cache Leak**: In-memory cache persists across logout/login on shared browser | High | Wire `getQueryClient().clear()` directly into `authStore.logout()`. |
| **Duplicate Toasts**: Mutation errors triggering both global cache and component-level toasts | Medium | Implement 2-second toast message deduplication in `src/lib/toast.ts`. |
