# Customizable PowerPoint Slide Studio & Workspace Store — Implementation Plan

## Overview
Add a full in-app **16:9 Slide Deck Studio** and **Workspace Store** to Senti, enabling agencies and brands to customize end-of-campaign presentations (and Phase 2 proposals) on an interactive canvas and export hybrid native `.pptx` files via Celery + `python-pptx` + Supabase Storage.

---

## Phase 1: Workspace Store (Backend + Supabase Storage + Sidebar Tab)
**Goal:** Allow Workspace Admins/Owners to store Brand Kits, up to **3 Logos**, and general Media Assets in Supabase Storage, and expose them in a new **Workspace Store** sidebar tab.

1. **Storage & MIME Support** (`sentimetri/backend/apps/core/services/storage.py`)
   - Add `.pptx` (`application/vnd.openxmlformats-officedocument.presentationml.presentation`) and `.svg` (`image/svg+xml`, or restrict to raster PNG/JPG/WEBP/GIF for PPTX compatibility) to `_guess_content_type`.
2. **Database Models** (`sentimetri/backend/apps/reports/models.py`)
   - `WorkspaceBrandKit`: `workspace` (OneToOne or FK), `name`, `primary_color`, `secondary_color`, `accent_color`, `background_color`, `text_color`, `font_family`, `is_default`, `created_at`, `updated_at`.
   - `WorkspaceAsset`: `workspace` (FK), `asset_type` (`LOGO` | `MEDIA`), `name`, `file_path` (Supabase Storage key), `content_type`, `file_size`, `width`, `height`, `uploaded_by`, `created_at`.
   - **Hard Cap Enforcement:** Enforce max **3** `LOGO` assets per workspace and max **20** `MEDIA` assets per workspace (max 5 MB each). Validate image magic bytes/dimensions with Pillow on upload.
3. **API Endpoints** (`sentimetri/backend/apps/reports/views.py`, `urls.py`, `serializers.py`)
   - `WorkspaceStoreViewSet` under `/api/v1/reports/workspace-store/`:
     - `GET /brand-kits/`, `POST /brand-kits/`, `PATCH /brand-kits/<id>/`, `DELETE /brand-kits/<id>/`
     - `GET /assets/`, `POST /assets/` (multipart upload -> Pillow validation -> Supabase `upload_bytes`), `DELETE /assets/<id>/` (deletes DB record & storage object), `GET /assets/<id>/content/` (authenticated proxy/stream for canvas & preview).
   - Permissions: `IsAuthenticated` to read workspace assets; `IsWorkspaceAdmin` to create/update/delete.
4. **Frontend UI** (`sentimetri/frontend/src/components/layout/Sidebar.tsx`, `sentimetri/frontend/src/app/(dashboard)/workspace-store/page.tsx`)
   - Add **Workspace Store** to `NAV` in `Sidebar.tsx`.
   - Build `/workspace-store` page with:
     - **Logos Section (3/3 slot counter):** Upload logo (disabled when 3/3 reached with prompt to delete one first), preview, and delete.
     - **Brand Kits Section:** Create/edit brand color palettes and fonts.
     - **Media Library Section:** Upload/delete backgrounds and images.

---

## Phase 2: SlideDeck Schema & Smart Pre-Populated Generator
**Goal:** Represent 16:9 slide decks as structured JSON persisted per campaign, pre-populated from live campaign data & `ReportDraft`, with dynamic data-binding.

1. **Database Models** (`sentimetri/backend/apps/reports/models.py`)
   - Add `CAMPAIGN_SLIDES_PPTX` to `GeneratedReport.ReportTypes`.
   - Create `SlideDeck` model (`OneToOneField` to `Campaign`, `theme` JSONField, `slides` JSONField, `updated_by`, `created_at`, `updated_at`).
2. **Slide Schema & Smart Generator** (`sentimetri/backend/apps/reports/services/slide_generator.py`)
   - Logical canvas: `960 × 540` (16:9 aspect ratio, maps 1:1 to `13.333" × 7.5"` in PowerPoint).
   - Element types: `text`, `shape`, `kpi`, `table`, `chart`, `image` (including `workspace_asset_id` for logos/media).
   - Auto-generates an 8-slide End-of-Campaign Performance deck from `PDFReportGenerator.generate_campaign_report_context(campaign, include_charts=False)` and `ReportDraft`:
     1. Cover Slide (Campaign Name, Brand, Dates, Logo slot)
     2. Executive Summary (4 KPI cards + Narrative Insight)
     3. Platform Performance (Platform Table + Chart + Insight)
     4. Sentiment Analysis (Sentiment Chart + Positive/Negative Summaries)
     5. Brand Mentions & Perception (Brand Sentiment KPIs + Qualitative Takeaways)
     6. Top Creator Performance (Creator Matrix Table + Insight)
     7. Native vs. Campaign Benchmarks (Comparison Cards + Insight)
     8. Strategic Recommendations (Action Cards)
   - Dynamic Data Binding: Elements with `dataBinding` (and `locked !== true`) resolve fresh values from live campaign context on `GET`, while preserving user position, size, and style overrides.
3. **API Endpoints** (`sentimetri/backend/apps/reports/views.py`, `urls.py`)
   - `GET/PATCH /api/v1/reports/decks/<campaign_id>/`: Returns resolved `slides`, `theme`, `liveData` (for charts/tables/KPIs), and saves edits.
   - `POST /api/v1/reports/decks/<campaign_id>/reset/`: Resets entire deck or a single `slide_id` back to the smart template.
   - `POST /api/v1/reports/decks/<campaign_id>/export/`: Creates a `GeneratedReport(report_type='CAMPAIGN_SLIDES_PPTX')` and queues Celery compilation.

---

## Phase 3: Hybrid Native `.pptx` Compiler & Celery Pipeline
**Goal:** Compile customized `SlideDeck` JSON + live data + Workspace Store logos/media into a native editable `.pptx` file in Supabase Storage.

1. **Dependencies** (`sentimetri/backend/requirements/base.txt`)
   - Add `python-pptx>=1.0.2` and `Pillow>=10.0.0`.
2. **PPTX Compiler** (`sentimetri/backend/apps/reports/services/pptx_generator.py`)
   - `PPTXReportGenerator.generate_campaign_pptx_report(report)`:
     - Fetches `SlideDeck` (or auto-generates default if none saved yet) and live campaign context.
     - Creates 16:9 `Presentation()` (`Inches(13.333)` × `Inches(7.5)`).
     - Maps `960 × 540` canvas coordinates to inches.
     - Renders `text` -> native PowerPoint textboxes; `shape` / `kpi` -> native rounded/rectangle shapes + text; `table` -> native PowerPoint tables; `image` -> fetches bytes from Supabase Storage (`download_bytes`) and embeds image; `chart` -> renders high-DPI transparent PNG via Matplotlib using the deck's active theme colors.
     - Uploads `.pptx` bytes to Supabase Storage and updates `report.file_path`.
3. **Celery Task** (`sentimetri/backend/tasks/report_tasks.py`)
   - Update `generate_pdf_report_task` (or add `generate_pptx_report_task`) to handle `CAMPAIGN_SLIDES_PPTX` reports and update `GeneratedReport.status`.

---

## Phase 4: 16:9 Slide Deck Studio Frontend
**Goal:** Build an intuitive, responsive in-app slide canvas editor with drag-and-drop Workspace Store logos, element manipulation, and `.pptx` export.

1. **Hooks & Types** (`sentimetri/frontend/src/lib/types.ts`, `hooks/queries/useSlideStudio.ts`, `hooks/mutations/useSlideStudioMutations.ts`)
   - TypeScript interfaces for `SlideDeck`, `Slide`, `SlideElement`, `WorkspaceAsset`, `WorkspaceBrandKit`.
2. **Slide Studio Page** (`sentimetri/frontend/src/app/(dashboard)/campaigns/[id]/slide-studio/page.tsx` + modular components)
   - **Top Bar:** Back to Campaign, Deck Title, Save status (auto-save + manual Save), Undo/Redo, Reset Slide, Export `.pptx` button (triggers `ReportProgressModal`).
   - **Left Slide Rail:** Slide thumbnails, reorder up/down, add slide, duplicate slide, delete slide.
   - **Center 16:9 Canvas:** Scaled 960×540 stage with click-to-select, drag-to-move, 8-point resize handles, snap guides, double-click inline text editing, lock/unlock data binding toggle, and drop target for Workspace Store logos/media.
   - **Right Inspector Panel:**
     - Element properties (position, size, font size, color, fill, border radius, opacity, lock, z-order, delete).
     - Theme & Brand Kit selector (apply Workspace Brand Kit or customize deck colors/fonts).
     - **Workspace Store Drawer:** Browse the workspace's uploaded logos (max 3) & media assets; click or **drag-and-drop** any logo directly onto the active slide.
3. **Navigation Integration**
   - Add "Customize Slides (PPTX)" buttons in `report-preview/page.tsx`, `CampaignHeader.tsx` / `CampaignModals.tsx`, and `/reports/page.tsx` (supporting `.pptx` download badges).

---

## Phase 5: Subagent Audits & Issue Resolution
1. Spawn 3 specialized subagents in parallel to audit:
   - **Code Quality & Architecture**
   - **Security** (upload validation, path traversal, RBAC, XSS/injection, SSRF)
   - **UI/UX & Accessibility**
2. Review all findings, fix every issue, and run backend tests + frontend typecheck/build.
