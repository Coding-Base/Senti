# Validation Guide: TanStack React Query Infrastructure Setup

This document specifies the validation gates, automated checks, and manual verification criteria required to certify that the infrastructure feature work is complete, bug-free, and safe to merge into the main branch.

This feature implements **Phase 1: Foundation & Core Infrastructure** of the overarching migration plan documented in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md).

---

## 1. Automated Validation Gates

Before requesting code review or merging the `feat/tanstack-query-infrastructure` branch, all of the following commands must execute with exit code 0:

### 1.1 Type Checking & Production Build
```bash
cd sentimetri/frontend
npm run build
```
- **Success Criteria**:
  - The Next.js build and TypeScript compilation complete with 0 errors.
  - `@tanstack/react-query-devtools` does not cause module resolution errors when built with dev dependencies omitted.
  - No type errors in `QueryProvider.tsx` or `queryKeys.ts`.

### 1.2 Linting & Static Analysis
```bash
cd sentimetri/frontend
npm run lint
```
- **Success Criteria**:
  - ESLint reports 0 errors and 0 warnings.
  - `QueryProvider.tsx` properly declares `'use client'` at the file header.
  - All query keys in `src/lib/queryKeys.ts` are declared `as const`.

---

## 2. Runtime & Browser Verification

### 2.1 SSR Hydration Integrity
- Start the local development server:
  ```bash
  npm run dev
  ```
- Navigate to:
  1. `http://localhost:3000/` (Landing page)
  2. `http://localhost:3000/login` (Auth route)
  3. `http://localhost:3000/dashboard` (Authenticated tenant layout)
  4. `http://localhost:3000/admin` (Admin control layout)
- **Success Criteria**:
  - Open Developer Tools -> Console.
  - Verify **zero React hydration mismatch warnings** (e.g. `Warning: Extra attributes from the server...` or `Text content does not match server-rendered HTML`).
  - Verify no errors indicating that `QueryClient` context was missing.

### 2.2 DevTools Presence & Environment Isolation
- **In Development (`NODE_ENV === 'development'`)**:
  - The TanStack React Query floating flower/badge is visible in the bottom corner of the viewport.
  - Clicking the badge opens the devtools drawer and shows an empty or active query list with default options (`staleTime: 60000`, `gcTime: 300000`).
- **In Production Build (`NODE_ENV === 'production'`)**:
  - Run `npm run build && npm run start`.
  - Open `http://localhost:3000/`.
  - Verify that the DevTools panel and floating badge are completely stripped from the production bundle (0 KB overhead).

### 2.3 Single-Instance Cache Persistence & Logout Eviction
- **Cache Persistence**:
  - Navigate between dashboard pages (e.g. `/dashboard` -> `/campaigns` -> `/dashboard`).
  - Verify via DevTools or probe hook that the browser does not instantiate a new `QueryClient` on each route navigation.
- **Logout Cache Purge**:
  - While logged in with cached data, click "Logout".
  - Inspect query cache in DevTools or console: verify all query data is cleared via `queryClient.clear()`.

### 2.4 401 Non-Retry Behavior
- In network tab, simulate an expired access token on a query request.
- **Success Criteria**:
  - The failed request is **not retried** (does not turn into 2 requests).
  - The user is redirected to `/login` without duplicate toast error popups.

---

## 3. Query Key Factory Contract Verification

Verify that `src/lib/queryKeys.ts` fulfills the contract strictly matching backend routes:

| Domain | Expected Query Key Signature | Example Output |
| :--- | :--- | :--- |
| **Auth** | `queryKeys.auth.me` | `['auth', 'me']` |
| **Workspaces** | `queryKeys.workspaces.brands(1)` | `['workspaces', 1, 'brands']` |
| **Campaigns** | `queryKeys.campaigns.list(1, { page: 2 })` | `['campaigns', 'list', { workspaceId: 1, page: 2 }]` |
| **Campaign Detail** | `queryKeys.campaigns.detail(42)` | `['campaigns', 'detail', '42']` |
| **Proposal Summary**| `queryKeys.campaigns.proposalSummary(42)` | `['campaigns', 'detail', '42', 'proposal-summary']` |
| **Compare Post** | `queryKeys.campaigns.comparePost(10)` | `['campaigns', 'compare-post', '10']` |
| **Influencers** | `queryKeys.influencers.detail(7)` | `['influencers', 'detail', '7']` |
| **Notifications** | `queryKeys.notifications.all` | `['notifications']` |
| **Admin Overview** | `queryKeys.admin.overview` | `['admin', 'overview']` |
| **Admin Pipeline** | `queryKeys.admin.pipelineCostsOverview` | `['admin', 'campaigns', 'pipeline-costs']` |

---

## 4. Regression Prevention Checklist

- [x] Existing non-migrated pages (`dashboard`, `campaigns`, `influencers`) still load data as before without disruption.
- [x] Zustand stores continue to function alongside the new `QueryProvider`.
- [x] MUI theme provider (`MuiProviders`) styles and tokens remain unaffected by `QueryProvider` nesting order.
- [x] Network tab confirms no infinite loops, thundering herd retries on 401s, or unthrottled fetch bursts.

---

## 5. Merge Readiness Checklist
When all sections above pass:
- [x] All code changes committed to `feat/tanstack-query-infrastructure`.
- [x] Production build and TypeScript check (`tsc --noEmit`) complete with 0 errors.
- [x] ESLint analysis completes with 0 errors.
- [x] Docker container stack starts and responds with HTTP 200.
- [x] Phase 1 marked as completed in the master checklist in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md).
