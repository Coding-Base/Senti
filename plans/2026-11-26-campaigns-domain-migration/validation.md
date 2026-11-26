# Validation Protocol: Phase 3 — Campaigns Domain & `useCampaignDetail` Refactor

## 1. Acceptance Criteria & Gates

To certify that Phase 3 implementation is complete and ready to merge into `main`, the following criteria must be satisfied:

### 1.1 Zero `useEffect` Network Requests
- No instance of `api.get`, `api.post`, `api.patch`, `api.delete`, or `fetch` remains inside any `useEffect` in:
  - `src/app/(dashboard)/dashboard/page.tsx`
  - `src/app/(dashboard)/campaigns/page.tsx`
  - `src/app/(dashboard)/campaigns/new/page.tsx`
  - `src/app/(dashboard)/campaigns/[id]/page.tsx`
  - `src/app/(dashboard)/campaigns/[id]/useCampaignDetail.ts`
  - `src/app/(dashboard)/campaigns/[id]/report-preview/page.tsx`
  - All sub-components under `src/app/(dashboard)/campaigns/[id]/_components/`

### 1.2 Pagination & Filter Stability
- In `campaigns/page.tsx`, switching pages preserves previous table content while the new page is in-flight via `placeholderData: keepPreviousData`.
- Rapidly toggling status filters (`ACTIVE`, `PAUSED`, `COMPLETED`, `ALL`) correctly updates query keys without race conditions or stale data overwrites.

### 1.3 Multi-Tenant Workspace Isolation
- When switching workspaces via `switchWorkspace()`, all campaign lists and detail views immediately reflect the new workspace context.
- Prior workspace campaign data is neither leaked nor rendered under the new workspace.

### 1.4 Docker Certification
- **TypeScript:** `docker run --rm -v "C:\Users\USER\Desktop\SENTRIMETRI\sentimetri\frontend\src:/app/src" sentimetri-frontend npx tsc --noEmit` must pass with **0 errors**.
- **ESLint:** `docker run --rm -v "C:\Users\USER\Desktop\SENTRIMETRI\sentimetri\frontend\src:/app/src" sentimetri-frontend npm run lint` must pass with **0 errors**.
- **Build:** `docker compose build frontend` must compile all 34 routes via Turbopack cleanly without warnings or errors.
- **Runtime:** `sentimentri_frontend` container must be healthy and respond with `HTTP 200 OK` at `http://127.0.0.1:3000`.

---

## 2. Verification Commands Checklist

```powershell
# 1. Static Verification: Zero useEffect network requests
git grep -n -E "useEffect\(.*api\." "frontend/src/app/(dashboard)/campaigns"
git grep -n -E "useEffect\(.*fetch" "frontend/src/app/(dashboard)/campaigns"

# 2. Docker TypeScript Compilation
docker run --rm -v "C:\Users\USER\Desktop\SENTRIMETRI\sentimetri\frontend\src:/app/src" sentimetri-frontend npx tsc --noEmit

# 3. Docker ESLint
docker run --rm -v "C:\Users\USER\Desktop\SENTRIMETRI\sentimetri\frontend\src:/app/src" sentimetri-frontend npm run lint

# 4. Docker Compose Rebuild
cd sentimetri; docker compose build frontend; docker compose up -d frontend

# 5. Live Endpoint Response
Invoke-WebRequest -Uri "http://127.0.0.1:3000" -UseBasicParsing | Select-Object StatusCode, StatusDescription
```
