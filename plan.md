# Plan: Instagram Tracked Post Metrics, Add Post Modal Flow & Auto-Polling

Branch: `fix/instagram-tracked-posts-and-modal-flow`

## Root Causes & Scope

### 1. Instagram Tracked Post `views = 0`, `shares = 0`, `saves = 0`, `ER = 0.00%`
- **Root Cause**: In `backend/tasks/fetch_tasks.py` (`fetch_tracked_post_metrics_task`), the `IG` branch only checks `cur.get('xdt_shortcode_media')` (missing `shortcode_media`, `items[0]`, or `media` wrapper shapes), does not extract `shares` (`reshare_count`, `share_count`, `shares`) or `saves` (`saved_count`, `saves`), and only checks a subset of view keys (`video_play_count`, `video_view_count`, `play_count`, `views`, `view_count`). For Instagram photo/carousel posts (where Instagram's API does not return `video_play_count`) or responses with `ig_play_count`/`fb_play_count`, `post.views` remains `0`, which causes `ER = 0.00%` in the campaign table even when likes & comments are high. Notably, `ProfileFetcher._fetch_instagram` already handles this by falling back to `int((likes + comments) * 5)` when `views == 0 and (likes + comments) > 0`.
- **Fix**:
  - Unwrap `xdt_shortcode_media`, `shortcode_media`, `media`, or `items[0]` cleanly in `fetch_tasks.py`.
  - Extract `likes`, `comments_count`, `shares` (`reshare_count`, `share_count`, `shares`), `saves` (`saved_count`, `saves`), and `views` (`video_play_count`, `video_view_count`, `ig_play_count`, `fb_play_count`, `play_count`, `views`, `view_count`, plus `clips_metadata`/`video_versions` or dict-safe int parsing).
  - When `post.views == 0 and (post.likes + post.comments_count) > 0`, apply the same `int((post.likes + post.comments_count) * 5)` fallback used in `ProfileFetcher` so Instagram image/carousel posts have consistent reach/ER metrics.
  - Add unit tests in `backend/apps/campaigns/tests.py` covering Instagram video/reel (`video_play_count`), `items[0]` / `ig_play_count` payloads, photo/carousel fallback (`views = (likes + comments) * 5`), and `shares`/`saves` extraction.

### 2. "Add a sponsored post link" Modal Flow
- **Root Cause**: Currently, `useCampaignDetail.ts` (`creatorOptions`) mixes assigned campaign influencers and unassigned workspace roster influencers into one flat `Select` dropdown inside `CampaignModals.tsx`.
- **Fix**:
  - By default, the modal's Creator selector (`Select`) shows **only influencers already assigned to the campaign** (`assignedCreatorOptions`).
  - Add a clear action button at the **top of the modal** (e.g., `+ Add another influencer` / `Back to assigned creators`) allowing the user to explicitly switch to searching/adding an unassigned workspace influencer via `SearchableSelect` (with optional fee input defaulting to `0`), and submit the post URL for capturing in the same single submit action.
  - If the campaign has no assigned influencers yet, show a clear inline prompt / default to the search-and-assign mode.

### 3. Automatic Metrics Polling After Adding a Post URL
- **Root Cause**: `capture_link` queues `fetch_tracked_post_metrics_task.delay(post.id)` asynchronously in Celery. In `useCampaignMutations.ts`, `useCaptureLink.onSuccess` invalidates `campaigns.detail` once immediately—before Celery finishes—and `useCampaign` has no `refetchInterval`, forcing the user to manually refresh the page to see polled metrics.
- **Fix**:
  - In `useCampaignDetail.ts` (and `useCampaignMutations.ts`), automatically poll `campaigns.detail(campaignId)`, `campaigns.analytics(campaignId)`, and `campaigns.comments(campaignId)` every `3000ms` whenever any `MONITORING` tracked post in the campaign has not yet completed its initial fetch (`!last_successful_fetch_at && consecutive_fetch_failures === 0`) or during a short post-capture window (capped at ~60s to avoid infinite polling if a task fails).
  - Show a subtle `"Syncing…"` indicator on pending posts in `ExecutionTab.tsx` so the user has immediate visual feedback while metrics are being polled.

## Verification & Review Plan
1. Implement Step 1 (Backend IG fix + unit tests) and run Django tests.
2. Implement Step 2 & Step 3 (Frontend modal flow + auto-polling + pending indicator) and verify TypeScript/Next.js build.
3. Spawn multiple subagents for a deep review from two perspectives:
   - **Perspective 1**: Correctness, edge cases, dropped logic, and UX flow review.
   - **Perspective 2**: Security, performance, race conditions, and API/error-handling review.
4. Address any findings, re-verify tests/build, and merge `fix/instagram-tracked-posts-and-modal-flow` into `main`.
