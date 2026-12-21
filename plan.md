# Plan: Campaign & Influencer Roster Fixes

Branch: `fix/campaign-and-roster-improvements`

## Phase 1 — Post Polling Credit Refund Bug, Comment Analysis, & Total Reach Zero-State
1. **Fix `fetch_tracked_post_metrics_task` (`backend/tasks/fetch_tasks.py`)**:
   - Import missing `check_and_deduct_for_workspace` (or use `deduct_for_workspace_tracked` + refund on comment dispatch failure) so `NameError` no longer crashes the task after `post.save()` and triggers an erroneous `Credit Refund` while skipping `analyze_post_comments_task`.
   - Ensure `analyze_post_comments_task` (`backend/tasks/sentiment_tasks.py`) robustly parses SociaVault comments across IG, TikTok, and X, and persists sentiment counts on `TrackedPost`.
   - Add unit tests in `backend/apps/campaigns/tests.py` / `backend/apps/billing/tests/test_credit_enforcement.py` verifying that polling a post with comments deducts credits cleanly without false refund and dispatches `analyze_post_comments_task`.
2. **Fix Total Reach Zero-State (`frontend/src/app/(dashboard)/campaigns/[id]/_components/ExecutionTab.tsx`)**:
   - When `allPosts.length === 0` (no live posts added yet), display `0` for **Total reach** instead of the sum of followers across the creator lineup.
   - When posts exist, compute/display reach from the active/posted creators (or post-backed reach) consistently.

## Phase 2 — Add Engagement Rate KPI to Proposal vs Live Results
1. **Update `ExecutionTab.tsx` (`Targets vs actual` tab)**:
   - Add **Engagement rate** (`totalEngagement / totalViews * 100` for Actual vs `estEng / estViews * 100` for Proposed, with percentage-point variance) to the **Proposal vs live results** comparison table alongside Audience reach, Views / impressions, Gross interactions, AAR, CR, and RE.

## Phase 3 — Performance Trend Uses SociaVault Post Publish Date
1. **Backend (`backend/tasks/fetch_tasks.py`, `backend/apps/campaigns/serializers.py`)**:
   - Ensure `published_at` is reliably extracted from SociaVault payloads for X (`legacy.created_at`, `tweet_created_at`, nested `tweet_results.result.legacy.created_at`), Instagram (`taken_at`, `taken_at_timestamp`, `caption.created_at`), and TikTok (`create_time`, `createTime`, `createTimeISO`) — including fallback extraction from `raw_api_response` in `TrackedPostSerializer` if `published_at` was previously null on existing posts.
2. **Frontend (`ExecutionTab.tsx`)**:
   - Ensure the Performance Trend chart strictly uses the post's publish date (`published_at` / extracted SociaVault date) and sorts trend points chronologically.

## Phase 4 — Auto-Save Progress for Campaign / Proposal Creation
1. **Frontend (`frontend/src/app/(dashboard)/campaigns/new/page.tsx`)**:
   - Persist wizard state (step, brand/campaign details, objectives, platforms, budget, selected creators & fees, etc.) to `localStorage` scoped by user/workspace.
   - Automatically restore saved draft on return, show a subtle saved-draft indicator / "Discard draft" option, and clear the draft upon successful campaign creation.

## Phase 5 — "Profile New Creator" Flow from Creator Lineup Selection
1. **Creator Lineup (`frontend/src/app/(dashboard)/campaigns/new/page.tsx`)**:
   - Add a **Profile new creator** button in the Creator Lineup Selection header/toolbar that navigates to `/influencers?add=1&returnTo=/campaigns/new` (after auto-saving current campaign draft).
2. **Influencer Roster (`frontend/src/app/(dashboard)/influencers/page.tsx`)**:
   - Detect `?add=1` query param to automatically open the "Request creator" / profile modal.
   - When `returnTo` is present, show a clear "Return to campaign" action (and/or offer to return immediately after profiling) so the user seamlessly continues building their campaign with their saved draft intact.

## Phase 6 — User-Scoped Organic Post Deletion
1. **Backend (`backend/apps/influencers/`)**:
   - Add a `HiddenOrganicPost` (or `UserHiddenOrganicPost`) model linking `(user, organic_post)` with a migration so deleting an organic post only hides it for that user (excluding it from their organic posts list and their user-scoped benchmark/metrics calculations) while keeping the `OrganicBenchmark` record intact globally for all other users.
   - Add `DELETE /api/influencers/<id>/organic-posts/<post_id>/` (or `POST .../hide/`) endpoint and filter `organic_posts` / `avg_views` / `avg_likes` / `avg_comments` / `OrganicBenchmark` queries for the requesting user.
2. **Frontend (`frontend/src/app/(dashboard)/influencers/[id]/page.tsx`)**:
   - Add a delete/remove button with confirmation on each organic post card in the **Organic posts** tab, calling the user-scoped delete endpoint and updating the list and averages immediately.

## Phase 7 — "Recently added" Sort Option on Creator Roster
1. **Backend (`backend/apps/influencers/views.py`)**:
   - Support `sort=recently_added` (ordering by `-created_at`, `-id`) in the influencer list endpoint.
2. **Frontend (`frontend/src/app/(dashboard)/influencers/page.tsx`)**:
   - Add `{ value: 'recently_added', label: 'Recently added' }` to the sort dropdown.

## Phase 8 — Verification, Dual-Subagent Audit, & Merge
1. Run backend Django tests and frontend `npm run lint` & `npm run build`.
2. Spawn 2 subagents in parallel:
   - **Subagent 1**: Code quality, edge-case loopholes, and security audit (IDOR, authz, credit/billing integrity, data isolation).
   - **Subagent 2**: UI/UX, state persistence, navigation flows, and responsiveness audit.
3. Address all findings, re-run tests & build, and merge `fix/campaign-and-roster-improvements` into `main`.
