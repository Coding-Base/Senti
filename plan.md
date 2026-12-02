# Plan: Auto-Route Missing Creator Search to Modal & Sync Official Display Name

Branch: `feat/creator-auto-route-and-name-sync`

## Overview
1. **Auto-route unmatched creator search**: When a user searches for a creator in the Creator Roster and no matching creator is found in the catalog, automatically open the "Request & profile creator" modal instead of displaying `"This creator is not yet in our database..."`.
2. **Fetch official creator display name**: Remove the manual `Creator display name *` input from the modal; automatically extract and persist the creator's actual account name from the fetched social profile data (Instagram, TikTok, or X) so Senti stays consistent with the creator's social account.

---

## Phase 1: Backend — Sync Official Creator Display Name from Social Profiles
- **Target files**:
  - `backend/apps/influencers/services/profile_fetcher.py`
  - `backend/apps/influencers/serializers.py` (verify `display_name` optional handling)
  - `backend/apps/influencers/tests.py`
- **Tasks**:
  1. Add a shared helper `_extract_official_display_name(raw_name)` / platform-specific name extraction in `profile_fetcher.py`:
     - **Instagram**: `user.get('full_name')` or `user.get('name')`
     - **TikTok**: `d.get('user', {}).get('nickname')` or `d.get('nickname')`
     - **Twitter / X**: `user_leg.get('name')` / `user_res.get('core', {}).get('name')` / `d.get('core', {}).get('name')` / `leg.get('name')` / `d.get('name')`
  2. In `ProfileFetcher.fetch_and_benchmark_global_influencer`, track whether an official name has been resolved during the run (priority: Instagram → TikTok → X) and update `global_inf.display_name` (stripped, max 255 chars).
  3. Ensure mirrored `Influencer.display_name` records are updated (already handled at step 7 of `fetch_and_benchmark_global_influencer`).
  4. Add unit tests verifying that `ProfileFetcher` updates `GlobalInfluencer.display_name` and linked `Influencer.display_name` from IG, TikTok, and X payloads, and respects priority/empty-name fallbacks.

## Phase 2: Frontend — Remove Display Name Input & Auto-Route Unmatched Search
- **Target files**:
  - `frontend/src/app/(dashboard)/influencers/page.tsx`
  - `frontend/src/hooks/mutations/useInfluencerMutations.ts`
- **Tasks**:
  1. Remove `displayName` state, the `Creator display name *` input (`#c-name`), and `!displayName.trim()` validation from `handleAddInfluencer`.
  2. Update modal helper text to explain that Senti automatically fetches the creator's official name, profile, posts, and comments.
  3. Update success toast in `handleAddInfluencer` to use `resp?.display_name || 'Creator'`.
  4. Make `display_name` optional in `CreateInfluencerPayload` (`useInfluencerMutations.ts`).
  5. Implement auto-routing to the modal when `search.trim().length > 0`, `filtered.length === 0`, `!isLoading`, and `!catalogLocked`:
     - Debounce (~500ms) so the modal does not pop up mid-keystroke; also allow immediate open on `Enter` in the search input when `filtered.length === 0`.
     - Track the last auto-opened search string (`lastAutoOpenedSearchRef`) so closing/cancelling the modal does not immediately re-open it for the same query.
  6. Remove the `"This creator is not yet in our database..."` message and `"Request & analyze ..."` empty-state copy, keeping a clean neutral fallback if the user dismisses the modal.

## Phase 3: Verification & Testing
- Run backend influencer unit tests (`apps.influencers.tests`).
- Run frontend TypeScript check (`npx tsc --noEmit`) and production build (`npm run build`).

## Phase 4: Multi-Subagent Code Quality Evaluation
- Spawn 3 independent subagents to review the implementation:
  1. **Security Risk Reviewer**: input validation, XSS/injection, auth/workspace isolation, API payload handling.
  2. **Architecture & Code Quality Reviewer**: modularity, duplication, error handling, state management, DB/ORM patterns.
  3. **UI/UX Reviewer**: debounce timing, modal dismissal behavior, accessibility, copy clarity, edge cases.
