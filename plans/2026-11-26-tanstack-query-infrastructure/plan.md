# Implementation Plan: TanStack React Query Infrastructure Setup

This plan breaks down the foundational setup of TanStack React Query v5 into 4 numbered task groups. It implements **Phase 1: Foundation & Core Infrastructure** defined in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md), incorporating all architectural review safeguards.

---

## Task Group 1: Dependency Verification & Toast Utility Setup

### 1.1 Verify Packages & DevTools
- Check `sentimetri/frontend/package.json` for `@tanstack/react-query@^5.62.0`.
- Install `@tanstack/react-query-devtools` as a dev dependency:
  ```bash
  npm install --save-dev @tanstack/react-query-devtools@^5.62.0
  ```

### 1.2 Implement Imperative Toast Helper with Deduplication
Create `sentimetri/frontend/src/lib/toast.ts`:
- Wrap `useToastStore.getState().addToast(...)`.
- Include a 2-second message deduplication window to prevent identical toasts stacking when component and cache error handlers both catch an error.
- Export `toast` from `src/components/ui/Toast.tsx` so existing imports remain backwards-compatible.

### 1.3 TypeScript Module Augmentation for Query Metadata
Create `sentimetri/frontend/src/types/tanstack-query.d.ts`:
- Augment `@tanstack/react-query` `Register` interface with `queryMeta` and `mutationMeta` (`suppressGlobalError?: boolean`, `errorMessage?: string`).

---

## Task Group 2: SSR-Safe QueryClient Singleton & Root Layout Integration

### 2.1 Implement `QueryProvider.tsx`
Create `sentimetri/frontend/src/providers/QueryProvider.tsx` with:
- `'use client'` directive.
- Dynamic `React.lazy` import for `ReactQueryDevtools` (only loaded when `NODE_ENV === 'development'`).
- `makeQueryClient()` factory function configuring:
  - `staleTime: 60 * 1000` (1 minute)
  - `gcTime: 5 * 60 * 1000` (5 minutes)
  - Smart retry function: aborts immediately on HTTP 401, 403, and 404; retries network failures once.
  - `networkMode: 'always'` on mutations (fast fail with toast when offline).
  - `refetchOnWindowFocus: false`
  - `refetchOnReconnect: true`
- Server-guarded `QueryCache` and `MutationCache` error handlers (`if (isServer) return;`), ignoring 401s handled by redirect.
- Singleton `browserQueryClient` cache pattern for browser runtime.
- Export `getQueryClient()` helper for out-of-react cache management (e.g. cache clearance on logout).

### 2.2 Mount Provider in Root Layout
Update `sentimetri/frontend/src/app/layout.tsx`:
- Import `QueryProvider` from `@/providers/QueryProvider`.
- Wrap the children tree inside `QueryProvider` alongside `MuiProviders`.

---

## Task Group 3: Centralized Query Key Factory Implementation

### 3.1 Create `src/lib/queryKeys.ts`
Implement the strongly-typed, hierarchical key factory strictly matching Django backend routes:
- **`queryKeys.auth`**: `me`, `invite(token)`
- **`queryKeys.workspaces`**: `all`, `list()`, `detail(id)`, `brands(workspaceId)`, `members(workspaceId)`
- **`queryKeys.campaigns`**: `all`, `lists()`, `list(workspaceId, filters)`, `details()`, `detail(id)`, `analytics(id)`, `comments(id)`, `proposalSummary(id)`, `sentimentComments(id, influencerId, sentiment)`, `comparePost(postId)`, `report(id)`
- **`queryKeys.influencers`**: `all`, `lists()`, `list(workspaceId, filters)`, `detail(id)`, `systemAnalytics`
- **`queryKeys.notifications`**: `all`, `list(workspaceId)`
- **`queryKeys.reports`**: `all`, `list(workspaceId)`, `status(reportId)`
- **`queryKeys.admin`**: `all`, `me`, `overview`, `notifications`, `auditLogs(filters)`, `campaigns(filters)`, `pipelineCostsOverview`, `campaignCosts(id)`, `configs`, `influencers(filters)`, `reports`, `systemHealth`, `apiSpend`, `dbStats`, `errorQueue(filters)`, `metrics`, `polling`, `scraperJobs`, `users(filters)`, `workspaces`, `invite(token)`

### 3.2 Wire Session Cache Eviction
Update `src/stores/authStore.ts` and `src/stores/adminAuthStore.ts`:
- In `logout()`: call `getQueryClient().clear()` to purge all cached tenant and admin data on sign-out.

---

## Task Group 4: Foundation Smoke Test & Probe Verification

### 4.1 Create Infrastructure Health Probe Hook
Create `sentimetri/frontend/src/hooks/queries/useQueryHealthProbe.ts`:
- Expose a simple hook that verifies the `QueryClient` is active and retrievable via `useQueryClient()`.
- Return client state details (e.g. `isReady: true`, default options verified).

### 4.2 Verify Build & Dev Environment
- Run `npm run build` to confirm zero compilation or TypeScript errors.
- Start dev server (`npm run dev`) and verify:
  1. Zero SSR hydration errors appear in the browser console.
  2. The TanStack Query Devtools floating badge appears in development.
  3. Existing non-migrated pages function without regression.
  4. Logging out cleanly clears the query cache without errors.
