# Plan: Full SEO Optimization

Branch: `feat/seo-optimization`

## Phase 1 — Technical SEO Foundation
1. **Site URL & Central SEO Config (`src/lib/seo.ts`)**
   - Support `NEXT_PUBLIC_SITE_URL` in `.env.example` and `frontend/Dockerfile` with safe fallback (`https://senti.ai`) and normalized origin helper.
   - Centralize brand name (`Senti`), default title/template, description, keywords, social handles, and shared Open Graph / Twitter metadata builders.
2. **Root Layout Metadata (`src/app/layout.tsx`)**
   - Add `metadataBase`, `title: { default, template: "%s | Senti" }`, `description`, `applicationName`, `keywords`, `authors`, `creator`, `publisher`, `category`, `alternates: { canonical: "/" }`, `openGraph`, `twitter`, `robots`, and `icons`.
3. **Crawling, Indexing & PWA Files**
   - `src/app/robots.ts`: Allow `/` and `/pricing`; disallow private/auth/API paths (`/dashboard`, `/admin`, `/campaigns`, `/influencers`, `/analytics`, `/billing`, `/reports`, `/settings`, `/profile`, `/login`, `/register`, `/verify-email`, `/invite`, `/onboarding`, `/api`); reference `/sitemap.xml`.
   - `src/app/sitemap.ts`: Include public indexable routes (`/` priority `1.0`, `/pricing` priority `0.8`) with `lastModified` and `changeFrequency`.
   - `src/app/manifest.ts`: Web app manifest with Senti name, short_name, description, theme/background colors, and icons.
   - `src/app/opengraph-image.tsx` & `src/app/twitter-image.tsx`: 1200×630 branded social preview images via `next/og` (`ImageResponse`).
   - `src/app/not-found.tsx`: Accessible 404 page with `noindex` metadata and links back to `/` and `/pricing`.
4. **Next.js Config (`next.config.ts`)**
   - Configure `images` (`formats: ['image/avif', 'image/webp']`, `remotePatterns` for Unsplash if needed) and `X-Content-Type-Options: nosniff` header.

## Phase 2 — Public Pages Metadata, Private Route `noindex`, & JSON-LD
1. **Public Route Server Wrappers & Metadata**
   - Refactor `src/app/page.tsx` into a Server Component exporting page-specific `metadata` (canonical `/`, OG, Twitter) + safe JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`) and rendering `HomePageClient.tsx`.
   - Refactor `src/app/pricing/page.tsx` into a Server Component exporting page-specific `metadata` (canonical `/pricing`, OG, Twitter) + safe JSON-LD (`WebPage` / `SoftwareApplication`) and rendering `PricingPageClient.tsx`.
2. **Private & Auth Route `noindex` Enforcement**
   - Add Server Component `layout.tsx` metadata (`robots: { index: false, follow: false }`, route titles) for `(auth)`, `(dashboard)` (wrapping `DashboardLayoutClient.tsx`), and `admin` (wrapping `AdminLayoutClient.tsx`) so authenticated, admin, and token-bearing auth pages are never indexed.

## Phase 3 — On-Page SEO, Semantic HTML, Accessibility & Core Web Vitals
1. **Heading Hierarchy Audit**
   - Ensure strict `<h1>` → `<h2>` → `<h3>` order with no skipped heading levels across all landing sections (`HeroSection`, `PlatformPillarsSection`, `ProductCarouselSection`, `IntelligenceSection`, `VerifiedAudienceSection`, `WorkflowSection`, `WhoWeServeSection`, `PricingSection`, `FAQSection`, `CTASection`, `StatsSection`, etc.) and `/pricing` (`<h1>` on `/pricing`).
2. **Image Optimization & Alt Text**
   - Migrate raw `<img>` tags in `CinematicSection.tsx`, `LetterSection.tsx`, and `StoriesSection.tsx` to `next/image` with explicit dimensions, `sizes`, and descriptive `alt` attributes.
   - Audit existing `<Image>` components (`HeroSection`, `WhoWeServeSection`, `ProductCarouselSection`, `IntelligenceSection`, `VerifiedAudienceSection`) for meaningful `alt` text and `aria-hidden="true"` on decorative SVGs.
3. **Semantic Landmarks, Links & Fonts**
   - Verify `<header>`, `<nav aria-label="...">`, `<main>`, and `<footer>` landmarks across public and auth pages.
   - Review `LandingFooter.tsx` links and SVG accessibility.
   - Ensure Google Fonts (`DM Sans`, `Fraunces` if used) load cleanly with `display=swap`.

## Phase 4 — Build & Lint Verification
- Run `npm run lint` and `npm run build` in `sentimetri/frontend`.
- Verify generated `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/opengraph-image`, and SSR HTML metadata/JSON-LD.

## Phase 5 — Multi-Subagent Adversarial Audit & Fixes
- Spawn parallel subagents to audit:
  1. **Security & Vulnerabilities**: JSON-LD XSS escaping, open redirects, exposed env vars, security headers, `robots.txt` information exposure.
  2. **UI/UX & Accessibility**: Heading hierarchy, alt text, ARIA labels, contrast, mobile responsiveness, broken links.
  3. **Code Logic, SEO & Quality**: Metadata completeness, canonical URLs, `noindex` coverage on all private/auth routes, Server/Client boundaries, TypeScript/React quality.
- Fix all discovered issues and re-verify `npm run lint` and `npm run build`.
