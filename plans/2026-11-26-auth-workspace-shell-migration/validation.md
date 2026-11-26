# Validation Guide: Authentication, Workspace & Shell Layer Migration (Phase 2)

This document specifies the validation criteria, automated gates, and verification procedures required to certify that **Phase 2: Authentication, Workspace & Shell Layer Migration** is complete, stable, and ready to merge into main.

This feature implements Phase 2 of the master migration plan documented in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md).

---

## 1. Automated Validation Gates

All of the following commands must execute cleanly with exit code 0 before code review or merge:

### 1.1 TypeScript Type Checking
```bash
docker run --rm sentimetri-frontend npx tsc --noEmit
```
- **Success Criteria**:
  - TypeScript compilation completes with 0 errors across the entire frontend.
  - Return types of `useCurrentUser()`, `useUserWorkspaces()`, `useWorkspaceBrands()`, and `useNotifications()` properly reflect domain types (`User`, `Workspace`, `Brand`, `NotificationsResponse`).

### 1.2 Linting & Static Code Analysis
```bash
docker run --rm -v "C:\Users\USER\Desktop\SENTRIMETRI\sentimetri\frontend\src:/app/src" sentimetri-frontend npm run lint
```
- **Success Criteria**:
  - ESLint reports 0 errors.

### 1.3 Containerized Next.js Build
```bash
cd sentimetri
docker compose build frontend
```
- **Success Criteria**:
  - `next build` compiles all 34 routes cleanly with Turbopack.
  - Zero hydration mismatch warnings during SSR and initial browser hydration.

---

## 2. Zero-useEffect Network Fetch Audit

Inspect the migrated files to guarantee zero network calls are invoked within `useEffect`:

| Target File | Permitted Effects | Forbidden Effects |
| :--- | :--- | :--- |
| `src/app/(dashboard)/layout.tsx` | Client session hydration (`initSession()`), sidebar init (`initSidebar()`), router redirect when unauthenticated | `fetchUserAndWorkspaces()`, `fetchBrands()`, `api.get` |
| `src/components/layout/DashboardTopBar.tsx` | Keyboard shortcut (`Ctrl+K`), click-outside listeners | `setInterval` calling `api.get`, search effect calling `api.get` |
| `src/stores/authStore.ts` | None (pure client state) | `api.get('/auth/me/')`, `api.get('/auth/workspaces/')` |
| `src/stores/workspaceStore.ts` | None (pure client state) | `api.get('/auth/brands/')` |
| `src/app/(auth)/login/page.tsx` | None | Direct `api.post` in effect |
| `src/app/(auth)/register/page.tsx` | None | Direct `api.post` in effect |
| `src/app/(auth)/invite/accept/page.tsx` | None | Raw `api.get` or `api.post` in effect |

---

## 3. Runtime & Functional Verification

### 3.1 Authentication & Session Life Cycle
1. **Unauthenticated Access**:
   - Access `http://localhost:3000/dashboard` with no token in `localStorage`.
   - User is redirected to `http://localhost:3000/login` via `router.replace` without history loop traps.
2. **Login Mutation**:
   - Enter credentials on `/login` and submit.
   - Form button shows loading spinner via `useLogin().isPending`.
   - On success, `access_token` is stored, queries `queryKeys.auth.me` and `queryKeys.workspaces.all` are invalidated and fetched, and user lands on `/dashboard`.
3. **Register Mutation**:
   - Fill out `/register` form.
   - On submit, `useRegister()` mutation executes `POST /auth/register/`.
   - On success, success toast is displayed and user is redirected to `/login`.
4. **Invite Acceptance**:
   - Access `/invite/accept?token=<valid_token>`.
   - `useInviteDetails()` loads invite metadata from `GET /auth/invitations/accept/?token=...`.
   - Submitting executes `POST /auth/invitations/accept/`, stores token, and redirects to `/dashboard`.
5. **Logout Cache Purge**:
   - Click "Logout" in top bar/sidebar menu.
   - `authStore.logout()` executes `getQueryClient().clear()`.
   - Query cache is empty; `localStorage` token is removed; user is redirected to `/login`.

### 3.2 Workspace & Brand Resolution & Backward Compatibility Bridge
1. On initial load of `/dashboard`, `useCurrentUser()` and `useUserWorkspaces()` resolve data.
2. `DashboardLayout` holds `<Loader2>` loading shell until user and workspaces resolve.
3. Once resolved, `syncServerState(user, workspaces)` populates Zustand store.
4. Unmigrated child pages (e.g. `/dashboard`, `/campaigns`, `/influencers`) and `Sidebar.tsx` read `useAuthStore` and render without `TypeError` or missing workspace errors.
5. Switching workspaces via `switchWorkspace(newId)` resets `active_brand_id` and invalidates workspace-scoped queries (`brands`, `campaigns`, `influencers`, `reports`).

### 3.3 Top Bar Notifications & Polling
1. When authenticated, top bar mounts `useNotifications()`:
   - Initial fetch executes `GET /notifications/`.
   - Badge displays correct unread notification count.
   - Request refetches every 30 seconds automatically.
   - If an error occurs, polling backs off to 60 seconds without permanent halt; zero toast error is displayed (`suppressGlobalError: true`).
2. Dismissing/clicking a notification executes `useMarkNotificationRead()` mutation with optimistic cache update.

### 3.4 Top Bar Debounced Search
1. Open search bar (`Ctrl+K` or click search icon).
2. Type query (e.g. "summer").
3. Search hook debounces input by 300ms, then queries `/campaigns/` and `/influencers/`.
4. Quick typing does not trigger dozens of intermediate fetch requests.

---

## 4. Merge Readiness Checklist
When all sections above pass:
- [x] All code changes committed to `feat/tanstack-query-auth-shell`.
- [x] Automated validation gates (TypeScript, ESLint, Docker build) pass with 0 errors.
- [x] Zero network requests inside `useEffect` verified across all 7 target files.
- [x] Phase 2 marked as completed in the master checklist in [plans/plan.md](file:///c:/Users/USER/Desktop/SENTRIMETRI/plans/plan.md).
