# Plan: Phase 3 — Campaigns Domain & `useCampaignDetail` Refactor

## Task Group 1: Query & Mutation Hooks Foundation
- [ ] 1.1 Create `src/hooks/queries/useCampaigns.ts`:
  - `useCampaigns(filters)`: List campaigns with workspace scoping, status filters, search term, and pagination (`placeholderData: keepPreviousData`).
  - `useCampaign(id)`: Single campaign details by ID.
  - `useCampaignAnalytics(id)`: Campaign tracking metrics & performance trend.
  - `useCampaignComments(id, filters)`: Campaign comments breakdown with sentiment filters.
  - `useCampaignProposal(id)`: Proposal summary & creator milestones.
  - `useCampaignReport(id)`: Generated report preview data.
- [ ] 1.2 Create `src/hooks/mutations/useCampaignMutations.ts`:
  - `useCreateCampaign()`: Creates a new campaign and invalidates `queryKeys.campaigns.lists()`.
  - `useApproveCampaign(id)`: Approves campaign proposal and starts execution.
  - `useRestartCampaign(id)`: Restarts paused or stopped campaign tracking.
  - `useCaptureLink(id)`: Triggers manual social link scrape & ingest.
  - `useAddManualPost(id)`: Adds manual post to campaign tracking.
  - `useDeleteCampaign(id)`: Removes campaign and invalidates list queries.

---

## Task Group 2: Dashboard & Campaigns List Migration
- [ ] 2.1 Refactor `src/app/(dashboard)/dashboard/page.tsx`:
  - Replace `Promise.allSettled` in `useEffect` with declarative `useCampaigns({ workspaceId, page_size: 5 })` and `useInfluencers({ workspaceId })`.
  - Wire metrics and recent campaign widgets directly to query state (`isPending`, `data`, `isError`).
  - Zero requests from inside `useEffect`.
- [ ] 2.2 Refactor `src/app/(dashboard)/campaigns/page.tsx`:
  - Replace manual `fetchCampaigns` in `useEffect` with `useCampaigns({ workspaceId, status, search: debouncedSearch, page })`.
  - Enable seamless pagination with `placeholderData: keepPreviousData`.
  - Wire search input with 300ms debounce.
  - Maintain filter pills (`ALL`, `ACTIVE`, `COMPLETED`, `PAUSED`).

---

## Task Group 3: Campaign Creation Flow Migration
- [ ] 3.1 Refactor `src/app/(dashboard)/campaigns/new/page.tsx`:
  - Replace manual fetch calls for brands and creators with `useWorkspaceBrands(activeWorkspaceId)` and `useInfluencers({ workspaceId })`.
  - Replace form submit API call with `useCreateCampaign()` mutation.
  - Connect loading states (`isPending`) to submit button spinner and disable form inputs during submission.
  - On success, navigate to `/campaigns/${data.id}`.

---

## Task Group 4: Campaign Detail View & `useCampaignDetail` Decomposition
- [ ] 4.1 Deconstruct `src/app/(dashboard)/campaigns/[id]/useCampaignDetail.ts`:
  - Replace 776 lines of imperative `useEffect` chains with modular queries (`useCampaign`, `useCampaignAnalytics`, `useCampaignComments`, `useCampaignProposal`) and mutations from `useCampaignMutations`.
  - Maintain backward-compatible return API for child components to eliminate breaking changes.
- [ ] 4.2 Refactor `src/app/(dashboard)/campaigns/[id]/page.tsx`:
  - Consume modular hooks with tab-based conditional fetching.
- [ ] 4.3 Refactor sub-components:
  - `_components/AnalyticsTab.tsx`: Wire to `useCampaignAnalytics`.
  - `_components/ExecutionTab.tsx`: Wire to `useCampaign`.
  - `_components/ProposalTab.tsx`: Wire to `useCampaignProposal`.
  - `_components/InsightsPanel.tsx`: Wire to campaign metrics.
  - `_components/CampaignModals.tsx`: Wire action buttons to mutation triggers.

---

## Task Group 5: Report Preview & Docker Certification
- [ ] 5.1 Refactor `src/app/(dashboard)/campaigns/[id]/report-preview/page.tsx`:
  - Replace `useEffect` fetch with `useCampaignReport(id)`.
  - Wire PDF/CSV export triggers to report mutations.
- [ ] 5.2 Validate with Docker certification:
  - `npx tsc --noEmit` in container: 0 errors.
  - `npm run lint` in container: 0 errors.
  - Container build via Turbopack: clean build.
  - Live HTTP health check at `http://127.0.0.1:3000`: 200 OK.
  - Verify zero `useEffect` network requests across all migrated files.
