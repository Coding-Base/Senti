# Senti Billing, Credit Engine, Small-Quantity Top-Ups & Anti-Abuse System — Master Plan

## 1. Codebase Audit Summary (Pre-Implementation Discovery)

### Backend (`sentimetri-billing/backend`)
- **Framework & Runtime:** Django 6.x + Django REST Framework + `djangorestframework-simplejwt` (`HS256`, `ACCESS_TOKEN_LIFETIME=1d`, `REFRESH_TOKEN_LIFETIME=7d`), Celery 5.x + Celery Beat with Redis (`REDIS_URL`), PostgreSQL (`DATABASE_URL`).
- **Settings & URLs:** Split settings (`sentimentri/settings/base.py`, `development.py`, `production.py`). API routes mounted under `/api/v1/` in `sentimentri/urls.py`.
- **Auth & Accounts (`apps/accounts`):**
  - Custom `User(AbstractUser)` with `USERNAME_FIELD = 'email'`, `role` (`ADMIN`/`VIEWER`), `is_platform_admin`, `admin_role` (`SUPER_ADMIN`/`DEVELOPER`/`SUPPORT`).
  - `Workspace` (`AGENCY`/`BRAND`, `owner` FK to `User`, polling tier intervals `t1_interval_hours`, `t2_interval_hours`, `t3_interval_hours`).
  - `WorkspaceMembership` & `WorkspaceInvitation`.
  - `AICreditUsage` tracks DeepSeek token usage per workspace.
- **Influencers & Campaigns (`apps/influencers`, `apps/campaigns`):**
  - `GlobalInfluencer` / `WorkspaceInfluencer` cache global influencer profiles across workspaces; fresh SociaVault pulls happen when cache misses or user triggers recalculation.
  - `Campaign` & `TrackedPost` polled periodically by `tasks.fetch_tasks.poll_active_posts_scheduled` (Celery Beat hourly).
- **Admin Panel (`apps/admin_panel`):**
  - Dedicated admin API routes under `/api/v1/admin/` with `is_platform_admin` + `admin_role` RBAC.
- **Integrations (`apps/integrations`):**
  - Webhook callbacks mounted at `/api/v1/webhooks/`.

### Frontend (`sentimetri-billing/frontend`)
- **Framework & State:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS, Zustand (`authStore`, `workspaceStore`, `adminAuthStore`), `@tanstack/react-query` v5 (`QueryProvider.tsx`, centralized `queryKeys.ts`, `hooks/queries/`, `hooks/mutations/`).
- **API Clients:** `src/lib/api.ts` (`access_token` bearer auth) and `src/lib/adminApi.ts` (`admin_access_token` bearer auth).

---

## 2. Security Threat Model & Mitigations

| Threat | Mitigation |
| :--- | :--- |
| **Credit Race Condition / Double-Spending** | All mutations on `UserSubscription.credit_balance` go exclusively through `apps.billing.services.wallet` using `transaction.atomic()` + `select_for_update()`. Direct `.save()` on `credit_balance` is forbidden. |
| **Webhook Forgery & Replay** | Verify `Paystack-Signature` (`t=<ts>,v1=<hex>`, reject `|now - ts| > 300s`, `HMAC-SHA512(f"{t}.{raw_body}", secret)`) and fallback `x-paystack-signature` (`HMAC-SHA512(raw_body, secret)`) using `hmac.compare_digest` on raw bytes before JSON parsing. Optional Paystack IP allowlist. |
| **Amount / Currency Substitution** | Never trust client-submitted amounts. Compute `expected_amount_kobo` server-side from DB `SubscriptionPlan` or `CreditTopUpConfig`. Verify server-to-server via `/transaction/verify/:reference` confirming `status == "success"`, `amount == expected_amount_kobo`, and `currency == expected_currency`. |
| **Webhook / Verify Double-Crediting** | `PaymentTransaction.reference` has a `UNIQUE` DB constraint; crediting locks the `PaymentTransaction` row with `select_for_update()` inside `transaction.atomic()` and checks `status != SUCCESS`. |
| **Disposable Email & Alias Free-Trial Farming** | Block `disposable-email-domains` + `BlockedEmailDomain` + MX DNS check; compute `canonical_email_hash` (lowercase, strip `+alias`, strip Gmail dots) and enforce one free trial per canonical identity; grant 50 trial credits ONLY after signed email verification. |
| **Proxy Spoofing & Brute-Force / Abuse** | Extract client IP from trusted reverse-proxy headers (`CF-Connecting-IP` / rightmost untrusted `X-Forwarded-For`); Redis-backed `IPBlacklist` middleware + Redis sliding-window rate limits on auth/billing endpoints. |
| **Sensitive Token Exposure at Rest** | Encrypt `paystack_customer_code` and `paystack_authorization_code` with AES-256/Fernet (`FIELD_ENCRYPTION_KEY`) in `BinaryField`. |

---

## 3. Six-Phase Implementation Roadmap

- **Phase 1 (`feat/phase-1-credit-schema-security`):** `apps.billing` models (`SubscriptionPlan`, `CreditTopUpConfig`, `CreditTopUpPack`, `UserSubscription`, `CreditLedger`, `PaymentTransaction`, `BlockedEmailDomain`, `IPBlacklist`), MultiFernet field encryption with explicit `DecryptionError`, atomic wallet service (`subscription_credits` + `topup_credits`), Unicode/IDNA canonical email normalization, `User` verification fields, `seed_plans` management command, migrations, and 47 passing tests. **(Completed & Tri-Reviewed)**
- **Phase 2 (`feat/phase-2-anti-abuse-auth`):** Disposable email & MX validation service (with subdomain/trailing-dot/parent-domain protection), signed single-use 24h email verification flow (`POST`-only) + 50-credit Free Trial auto-provisioning on verification (with partial unique constraint & row-locked alias defense), trusted IP extractor (with IPv4-mapped IPv6 normalization), Redis-synced `IPBlacklist` middleware, Redis rate limiting (registration, verification, resend, login), read-only `UserSerializer.email`, and 65 passing tests. **(Completed & Tri-Reviewed)**
- **Phase 3 (`feat/phase-3-paystack-billing-topups`):** Paystack client (URL-quoted refs), subscription & small-quantity top-up endpoints (min `₦100` / 10,000 kobo floor, rate-limited, shared init/verify helpers), dual-header Paystack webhook (`Paystack-Signature` 300s replay protection + `x-paystack-signature`, `subscription.create`/`subscription.disable`, `REVERSED` block, PII redaction), rollover & expiry Celery task, and 76 passing tests. **(Completed & Tri-Reviewed)**
- **Phase 4 (`feat/phase-4-credit-enforcement`):** Credit deduction & zero-credit hard lockout across influencer profile pulls (`create`, `retrieve`, `add_from_catalog`, `perform_update`, `refresh`: cache hit = 0 credits, fresh pull = 1 credit/platform), campaign creation/approval/restart/link capture/AI insights, and scheduled post polling (`fetch_tracked_post_metrics_task`, `poll_active_posts_scheduled`), cross-workspace IDOR defenses (`user_can_access_workspace`), cross-tenant `SystemAnalyticsViewSet` scoping, returning structured `402 Payment Required` payload (`INSUFFICIENT_CREDITS`) for frontend Paywall Modal, and 86 passing tests. **(Completed & Tri-Reviewed)**
- **Phase 5 (`feat/phase-5-admin-plans-ui`):** Admin RBAC endpoints for Plans CRUD + Paystack sync, Top-Up rate & preset packs CRUD (with automatic incompatible-pack deactivation), User wallet manual grant/deduct/set (preserving subscription buckets under lock + atomic audit logs), `BlockedEmailDomain` & `IPBlacklist` management (with CIDR preservation, self-ban & broad-CIDR guards, Redis sync), Admin Dashboard UI using 100% TanStack Query v5, `tsc --noEmit` passing, and 94 passing tests. **(Completed & Tri-Reviewed)**
- **Phase 6 (`feat/phase-6-home-pricing-tanstack-ui`):** Public Pricing section/page, Billing & Top-Up page (preset micro-packs + custom credit quantity calculator + Paystack checkout + ledger + Paystack cancellation sync), global `402` Paywall Modal (with unverified-email verification CTA), and email verification banner/flow using 100% TanStack Query v5 (`queryOptions`, centralized `queryKeys`, surgical invalidation, zero `useEffect` fetching), plus backend contract/security hardening, `tsc --noEmit` passing (`0` errors), and `98` passing backend billing tests. **(Completed & Tri-Reviewed)**
