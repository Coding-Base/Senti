# Requirements: Phase 3 — Campaigns Domain & `useCampaignDetail` Refactor

## 1. Overview & Context
This specification covers **Phase 3** of the Senti platform TanStack Query v5 migration, focusing on the **Campaigns Domain and Dashboard**.
Previously, `dashboard/page.tsx`, `campaigns/page.tsx`, `campaigns/new/page.tsx`, and `campaigns/[id]/page.tsx` executed direct network requests via `api.get` and `api.post` from inside `useEffect` hooks, lifecycle callbacks, and a monolithic **776-line custom hook** (`useCampaignDetail.ts`).

This phase transitions the entire Campaigns surface to declarative TanStack React Query v5 hooks with zero requests originating from inside `useEffect`, structured around a modular hook architecture and backed by the central hierarchical key factory (`queryKeys.campaigns`).

---

## 2. Scope & Target Files

### 2.1 Target Pages & Components
1. **`src/app/(dashboard)/dashboard/page.tsx`**:
   - Replaces `Promise.allSettled` in `useEffect` fetching campaigns and influencers with `useCampaigns({ workspaceId, limit: 10 })` and `useInfluencers({ workspaceId })`.
   - Eliminates manual `isLoading` state management.
2. **`src/app/(dashboard)/campaigns/page.tsx`**:
   - Replaces `fetchCampaigns` callback in `useEffect` with `useCampaigns(filters)`.
   - Preserves previous data during page navigation using TanStack Query v5 `placeholderData: keepPreviousData`.
   - Implements reactive search debouncing (300ms) and status filtering (`ALL`, `ACTIVE`, `COMPLETED`, `PAUSED`).
3. **`src/app/(dashboard)/campaigns/new/page.tsx`**:
   - Replaces raw `api.get` for brands and influencers with `useWorkspaceBrands(activeWorkspaceId)` and `useInfluencers({ workspaceId })`.
   - Migrates form submission to `useCreateCampaign()` mutation.
   - On success, invalidates `queryKeys.campaigns.all` and navigates to `/campaigns/${newCampaign.id}`.
4. **`src/app/(dashboard)/campaigns/[id]/useCampaignDetail.ts` & Sub-Components**:
   - Deconstructs the 776-line monolithic hook into modular domain hooks:
     - `useCampaign(id)`: Base campaign object & status (`GET /api/v1/campaigns/${id}/`).
     - `useCampaignAnalytics(id)`: Real-time tracking performance (`GET /api/v1/campaigns/${id}/analytics/`).
     - `useCampaignComments(id, filters)`: Paged comments with sentiment breakdown (`GET /api/v1/campaigns/${id}/comments/`).
     - `useCampaignProposal(id)`: Proposal summary & influencer deliverables (`GET /api/v1/campaigns/${id}/proposal-summary/`).
     - `useCampaignMutations(id)`: Atomic action handlers (`useApproveCampaign`, `useRestartCampaign`, `useCaptureLink`, `useAddManualPost`, `useRemoveInfluencer`, `useUpdateDeliverableStatus`).
   - Refactors sub-tabs:
     - `_components/AnalyticsTab.tsx`
     - `_components/ExecutionTab.tsx`
     - `_components/ProposalTab.tsx`
     - `_components/InsightsPanel.tsx`
     - `_components/CampaignModals.tsx`
     - `_components/CampaignHeader.tsx`
5. **`src/app/(dashboard)/campaigns/[id]/report-preview/page.tsx`**:
   - Migrates report preview query to `useCampaignReport(id)` (`GET /api/v1/campaigns/${id}/report/`).
   - Migrates report export mutations (`POST /api/v1/reports/`).

### 2.2 New Foundation Files
- **`src/hooks/queries/useCampaigns.ts`**: Encapsulates all read queries for campaigns, lists, analytics, comments, and reports.
- **`src/hooks/mutations/useCampaignMutations.ts`**: Encapsulates all campaign creation, lifecycle mutations, and optimistic updates.

---

## 3. Architectural Decisions

1. **Modular Hook Architecture:**
   - Instead of a single monolithic hook that fires all requests on mount, sub-resources (`analytics`, `comments`, `proposal-summary`) are split into independent queries enabled based on campaign existence and active tab context.
   - Preserves a clean compatibility bridge so sub-components receive strongly typed data without unnecessary prop-drilling.
2. **Zero `useEffect` Network Calls:**
   - Absolute prohibition of `api.get`, `api.post`, `api.patch`, `api.delete`, or native `fetch` inside any `useEffect`.
   - All state transitions and side effects are expressed via declarative query hooks, event handlers, and mutation callbacks (`onSuccess`, `onError`, `onSettled`).
3. **Multi-Tenant Workspace Scoping:**
   - Every campaign query is strictly scoped to `activeWorkspaceId`.
   - When the active workspace changes in `authStore`, all previous workspace queries are cleanly invalidated or cancelled, preventing cross-tenant data contamination.
4. **Pagination & Filter Stability (`keepPreviousData`):**
   - In `campaigns/page.tsx`, switching pages or changing status filters keeps previous data visible via `placeholderData: keepPreviousData` while fetching new pages in the background, eliminating UI jarring and empty-state layout shifts.
5. **Optimistic Updates & Surgical Invalidation:**
   - Action mutations (e.g., approving a campaign or updating a deliverable status) perform optimistic cache updates on `queryKeys.campaigns.detail(id)` and surgically invalidate related keys upon settlement.
