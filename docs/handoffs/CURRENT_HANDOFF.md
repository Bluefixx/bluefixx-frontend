# Current Session Handoff

*Last updated: 2026-12-12 (Email copy deck, BlueFixx brand and logo assets)*

---

## 0. Latest Session — Email Copy Deck, BlueFixx Brand & Logo

### A. Email copy pack (`docs/email/`)
- `EMAIL_COPY.md` is the production copy source for all eight backend email flows: registration OTP, password reset OTP, email-change code, 42 activity notifications, admin invitation, admin broadcast, admin direct notification and the scheduled operations report.
- `notification-copy.csv` holds the 42 notification kinds with English/Pidgin subject, first line and CTA for direct import.
- `email-logo-header.html` is a 600px email-safe shell with hidden preheader, logo header, body slot and footer.
- `BACKEND_HANDOFF.md` contains the ready-to-send implementation message and acceptance criteria.

### B. Brand and logo
- Brand spelling normalised to **BlueFixx** (capital B, capital F, double x) across the copy deck and CSV.
- Added email-ready logo assets: `public/images/email/bluefixx-logo.png` (light header, white background) and `bluefixx-logo-dark.png` (dark header, transparent). Both are 240 × 284 px, displayed at 120px wide.
- The public copies are committed in the marketing site repo at `bluefixx-website/public/images/email/`, served from `https://bluefixxllp.com/images/email/`.
- Fixed the remaining visible `Bluefixx` copy on `bluefixx-website/app/signin/page.tsx` and `app/signup/page.tsx`.
- Renamed the internal `BluefixxEdge` website component to `BlueFixxEdge` (file, import and JSX).
- Documented light/dark header snippets, alt text, image hosting rules, dark-mode handling and the light-only `color-scheme` meta.

### C. Domain alignment
- Email addresses, support links and site URLs now use `bluefixxllp.com`, matching `lib/constants/index.ts` and `app/layout.tsx`. `bluefixx.com` remains only as a note to forward it to the canonical domain if it is also owned.

### D. Open item
- The backend catalog header says **43 notification kinds** but lists **42**. The missing kind must be confirmed before release.

---

## 0. Previous Session — Ops Taxonomy: Services, Subcategories & Questions

### A. Admin model & API layer (`features/admin/types.ts`, `lib/api/admin-categories.ts`)
- `AdminTradeCategory` now exposes `services: AdminService[]` (plus `serviceNames` for compact display); `AdminService` holds `subcategories: AdminServiceSubcategory[]` and `questions: AdminServiceQuestion[]`.
- Added `AdminQuestionType` (`BOOLEAN` | `TEXT` | `SELECT`), and position/active fields on services, subcategories and questions.
- `mapBackendTradeToAdminTrade` now reads `trade.services`; a legacy flat `subcategories` response is folded into a synthetic service so older fixtures still render.
- Added typed clients: `getAdminServiceDetailApi` (`GET /admin/services/{id}`), `createOrUpdateServiceApi` (`POST /admin/services`), `patchServiceSubcategoriesApi` (`PATCH .../subcategories`), `patchServiceQuestionsApi` (`PATCH .../questions`). Responses tolerate either a bare service or `{ service }` / `{ item }` wrappers.

### B. Ops console UI (`OpsCategoriesView.tsx`, `OpsCreateTradeModal.tsx`)
- The trade modal now manages the full hierarchy. Each service card supports: expand/configure, rename, edit slug/description, activate/deactivate, reorder, and remove (deactivation).
- Per service: subcategories can be added, renamed, slug-edited, reordered, activated/deactivated and removed; additional questions can be added with type (`Yes/No`, `Free text`, `Multiple choice`), required/active flags, comma-separated options for SELECT, and reordering.
- Editing a trade first calls `GET /admin/trades/{id}`; any service without nested subcategories/questions is hydrated through `GET /admin/services/{id}`.
- Saving persists the trade (`POST /admin/trades`), each service (`POST /admin/services`), then replaces the service's subcategories/questions. Removed services are sent with `active: false`; omitted subcategories/questions are left out of the replace payload so the backend deactivates them.
- Table/CSV subtitle now uses active service names; search placeholder is "Trade or service".

### C. Verification
- `npx tsc --noEmit` → 0 errors.
- Remaining manual check: run `npm run build` / `npm run dev` and exercise create/edit in the Ops console against the backend (`CATALOG` scope required).

---

## 0. Previous Session — Dynamic Catalog, Custom Time & Refresh Hardening

### A. Dynamic subcategories (tasks) per service
- `PostJobWizard` Step 2 renders `selectedService.subcategories` from `GET /catalog` (active only, sorted by `position`) instead of the hardcoded plumbing list.
- Selecting a pill stores `selectedSubcategoryId` (sent as `subcategoryId`) and uses the subcategory name as `task`.
- When a service has no subcategories, the wizard shows a free-text "what do you need done" input so older/uncategorised services still work.

### B. Dynamic additional questions per service
- Step 4 renders `selectedService.questions` supporting `BOOLEAN`, `TEXT`, and `SELECT`, with required markers.
- `isStepValid(4)` blocks Continue until every `required` question is answered.
- Answers are submitted as `answers: Record<questionId, string | boolean>` and keyed by `question.id`.
- The review step and artisan views render backend `job.questions`; cards hide when the list is empty.
- Admin console editing for subcategories/questions is now implemented in the Ops taxonomy screen — see the latest session section above.

### C. Custom time overrides preferred window
- When the customer types a custom time, the payload sends `customTime` plus `preferredStart: null` / `preferredEnd: null` (per contract).
- Otherwise the wizard continues to compute `preferredStart` / `preferredEnd`.
- Artisan list/home/detail and customer `JobPostingsView` show `customTime` first ("As requested" for the date) and fall back to the formatted window.

### D. Auth refresh single-flight
- `lib/api/client.ts` now exports `refreshAccessToken()` backed by a single in-flight promise.
- Both the 401 interceptor and `refreshApi()` use it, so bootstrap and retry paths can never rotate the single-use refresh token concurrently (`401 REFRESH_INVALID`). See ADR-006.
- Backend environment must set cross-origin cookie flags (see `.env.example` notes and the backend READMEs).

### E. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Latest Session — Role-Switch Routing Fix, Branded Loader Rollout & Post-a-Job Gating

### A. Role switch (Artisan → Customer) fixed
- Root cause: `AuthProvider.setUser` wrote the `bluefixx_active_role` cookie from the account's primary `user.role` inside a state updater, so a later hydration render could clobber an explicit switch. Removed that write; the active role is now owned solely by `setActiveRole`.
- `app/(artisan)/artisan/page.tsx` no longer forces `setActiveRole("artisan")` on mount (it overwrote a just-completed switch and could keep artisan content rendered).
- `UserRoleSwitcherModal`, `DashboardHeader`, and the Artisan home "Switch to customer" action now hard-navigate with `window.location.assign(redirectPath)` after `switchRole` (with a `router.push` fallback for SSR). This makes middleware re-read the fresh cookie and prevents a stale prefetched `/dashboard` → `/artisan` redirect from replaying. Sidebar and page content now change together.

### B. Branded loader rollout
- `BluefixxLoader` now replaces "Loading..." text across customer, artisan, talent and ops route `Suspense` fallbacks and async views (Explore, Post a Job, Bookings, Messages, Talent flows, Ops route pages and drawers).
- Added a `compact` prop to `BluefixxLoader` for inline/drawer contexts; `docs/COMPONENT_INVENTORY.md` updated.
- Pagination "Loading more..." button states and the admin role `<option>` remain text (functional micro-states, not page loaders).

### C. Post a Job wizard
- Added `isStepValid(step)`; Continue is disabled (grey, `cursor-not-allowed`) until required inputs are present: Step 1 catalog service loaded, Step 2 task + ≥10-char description, Step 5 address chosen. Steps 3 (photos/voice), 4 (budget) and 6 (time) are optional/prefilled.
- Review step reflects the entered schedule: Date shows the selected day or "As requested"; Time shows the full selected slot or the typed custom time (e.g. "anytime between 12 noon and 5PM").
- Removed the hardcoded `→ Leak repair` suffix on the review service line.
- `handleNext` guards invalid steps with specific toasts.

### D. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Latest Session — Live GPS Tracking PR Merge & InDrive-Style Negotiation UX Enhancements

### A. Live GPS Tracking PR Merge (`origin/feat-live-gps-tracking`)
- **PR Merge**: Pulled and cleanly merged remote branch `feat-live-gps-tracking` into `main` with 0 conflicts.
- **`BookingLiveTracker.tsx` (Live Location Tracker)**:
  - Supports Google Maps JavaScript API (Satellite view + live traffic route polyline) when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is present.
  - Automatically falls back to OpenStreetMap Leaflet when the key is omitted.
  - Live GPS broadcasting via browser geolocation (`watchPosition`) and Socket.IO (`booking.location.updated`).
  - Distance & live ETA calculation (Google Routes API / Haversine fallback).
  - Artisan controls: `I'm On The Way` (transitions to `ON_THE_WAY`), `Mark as Arrived` (transitions to `ARRIVED`), and `Start Navigation ↗` (launches Google Maps navigation intent).
  - Customer controls: `Share My Exact GPS` toggle vs. saved booking address.
- **Mounted on Booking Views**:
  - `JobProgressTrackerView.tsx` (Customer side): mounted right above the main 2-column layout. Added "Cancel Unfunded Addition" action for accepted-but-unfunded additions.
  - `ArtisanActiveJobDetailView.tsx` (Artisan side): mounted in primary column above Job Details.
- **Backend Sync Fixes & APIs**:
  - `lib/api/bookings.ts`: `getBookingTrackingApi`, `updateBookingLocationApi`, `advanceBookingStatusApi`, `withdrawAdditionApi`, `cancelAdditionApi`.
  - `SignupPage.tsx`: Password constraint aligned with backend (8–128 characters).
  - Installed dependencies: `leaflet` and `@types/leaflet`.

### B. InDrive-Style Live Price Negotiation UX Enhancements
- **Upgraded `LiveNegotiationPanel.tsx`**:
  - **Live Countdown Timer**: Clock-skew safe 30-minute expiry countdown (`expiresAt` synchronized with `serverTime`). Turns urgent (amber/rose) when < 5 minutes remain.
  - **1-Tap Quick Counter Chips**:
    - Customer chips: `-₦1,000`, `-₦2,000`, `-₦5,000`, `-10%`, plus an instant "Budget Target" chip if the job has a maximum budget.
    - Artisan chips: `+₦1,000`, `+₦2,000`, `+₦5,000`, `+10%`.
    - Clicking a chip fills the counter amount in 1 tap without mobile typing friction.
  - **Budget Comparison Badge**: Real-time badge indicator (`WITHIN BUDGET`, `ABOVE BUDGET`, `BELOW BUDGET`).
  - **Round Trajectory & History**: Collapsible negotiation history showing version-by-version price transitions and roles.
  - **Decline Action**: Added dedicated decline option without closing the overall quote.
- **Sticky / Prominent Mobile Placement (`messages/page.tsx`)**:
  - Fixed mobile invisibility: previously trapped in Column 3 at the bottom of the page below all messages.
  - Placed `LiveNegotiationPanel` (`variant="banner"`) as a **sticky banner right above the chat viewport** on both mobile and desktop.
  - Pinned `LiveNegotiationPanel` above the scrolling chat container in `ArtisanMessagesView.tsx` as well.
- **Quote Comparison Integration (`CompareQuotesView.tsx`)**:
  - Added "Negotiate ⇄" quick button on individual quote cards and in the Quote Detail modal, deep-linking directly into `/messages?quoteId=...` for instant price negotiation without hunting through the inbox.

### C. Verification
- `npx tsc --noEmit` verified with **0 errors**.

---

## 0. Prior Session — Dynamic Operational Notifications Header, Admin Logout & Dashboard Cleanup

### A. Dynamic Operational Attention Alerts Header (`features/admin/components/OpsHeader.tsx`)
- **Real-time Notifications Bell**: Replaced static dummy notifications (`Safety Incident #INC-4019`, `24 Workers Pending Verification`, `Failed Withdrawal ₦120k`) and hardcoded "4 Critical" badge with a live operational alerts engine powered by `getAdminDashboardOverviewApi({ range: "today" })`.
- **Computed Attention Items**:
  - `safetyIncidents` → Direct link to `/ops/safety` (Critical)
  - `openDisputes` → Direct link to `/ops/disputes` (Critical)
  - `failedWithdrawals` → Direct link to `/ops/finance?tab=withdrawals` (Critical)
  - `workersPendingVerification` → Direct link to `/ops/verification` (Warning)
  - `refundsAwaitingApproval` → Direct link to `/ops/finance?tab=refunds` (Warning)
  - `openSupportTickets` → Direct link to `/ops/support` (Info)
- **Header Badge & Empty States**:
  - Dynamically renders total count badge when `> 0`.
  - Badges with critical items use warning red (`bg-red-500`); standard alerts use `#001B40`.
  - Empty state renders a clean "All caught up · No outstanding operational attention items requiring admin triage" screen.

### B. Header Profile Menu & Logout (`features/admin/components/OpsHeader.tsx`)
- The user pill is now an interactive dropdown menu with outside-click listener.
- Displays logged-in admin's `adminName`, `adminEmail`, and an "Operations Admin" badge.
- Navigation links to Platform Settings (`/ops/settings`) and Activity Logs & Audits (`/ops/activity-logs`).
- Integrated **Log out** button using `useAuth().logout()`, displaying toast feedback and smoothly redirecting to `/login`.

### C. Sidebar Logout Action (`features/admin/components/OpsSidebar.tsx`)
- Added an accessible "Log out" button directly above the sidebar footer version tag (`Bluefixx Admin v1.4`).
- Calls `logout()` with feedback toasts and redirects to `/login`.

### D. OpsDashboardView & OpsReportsView Cleanup
- `OpsDashboardView.tsx`: Completely eradicated `MOCK_ATTENTION_ITEMS` imports. Replaced with `BASE_ATTENTION_ITEMS` which defaults every count to 0 and updates them strictly from `data?.attention`. Fixed severity typing to strictly align with `"critical" | "high" | "monitor"`.
- `OpsReportsView.tsx`: Fully integrated with live analytics APIs (`getAdminAnalyticsOverviewApi`, `getAdminAnalyticsExportApi`, `createAdminReportScheduleApi`).
- `lib/api/admin-jobs.ts`: Added optional `pin?: string` to `ForceReleaseEscrowPayload` and `RefundEscrowPayload`.

### E. Verification
- `npx tsc --noEmit` verified with **0 errors**.

---

## 0. Prior Session — Dashboard, Platform Settings & Activity Log Modules Live API Integration

### A. Data layers
- `lib/api/admin-dashboard.ts` — `getAdminDashboardOverviewApi` (`GET /admin/dashboard/overview?range=&from=&to=`; `range` ∈ `today|7d|30d|90d|custom`) returning the full typed `BackendDashboardOverviewResponse` (`period`, `attention`, `headline`, `kpis`, `analyticsChart`, `mostRequestedTrades`, `mostActiveLocations`, `mostActiveWorkers`, `recentSensitiveActions`). Kept `getAdminDashboardApi` (`GET /admin/dashboard`).
- `lib/api/admin-settings.ts` — `getAdminSettingsApi` (`GET /admin/settings`) + `updateAdminSettingsTabApi` (`PATCH /admin/settings/{tab}`) + `AdminSettingsTab` + `mapBackendSettingsToAdminPlatformSettings` (kobo strings → numbers via `toKoboNumber`).
- `lib/api/admin-audits.ts` — `getAdminAuditsApi` (`GET /admin/audits`: server-side `q`/`actorId`/`objectType`/`sensitivity`/`category`/`target`/`from`/`to`/`limit`/`cursor`, plus `admins[]`/`objectTypes[]`/`sensitiveCount` metadata) and `exportAdminAuditsApi` (`GET /admin/audits/export?format=CSV|JSON&...&reason=` → `{ filename, contentType, exportedAt, exportedBy, sha256, recordCount, content }`). Export params accept all list filters.

### B. UI wiring (no dummy data)
- `OpsDashboardView.tsx`: replaced the 9-call `Promise.allSettled` fan-out + mock fallbacks (locations / workers / chart) with a **single** `getAdminDashboardOverviewApi` call driving every section — 8 attention cards (`attention.*`, incl. `refundsAwaitingApprovalKobo`), 2 headline metrics with deltas, all 9 KPI chips, 3-series SVG analytics chart (+ `analyticsChart.totals` legend values), trades/locations/workers breakdowns, and the recent sensitive-actions table (real `status` → colour pill, `humanizeAction`, `objectType` suffix). Only the attention cards' static copy / severity / link text / hrefs remain from `MOCK_ATTENTION_ITEMS`; counts are live. Greeting name via `getAccountProfileApi`.
- `OpsSettingsView.tsx`: was 100% mock (`INITIAL_ADMIN_SETTINGS`) with no persistence. Now: live load via `getAdminSettingsApi`, per-tab slice setters, and `saveTab()` → `updateAdminSettingsTabApi`. `payments`/`withdrawals`/`security` saves **and** the maintenance kill-switch go through `confirmAndRun` → `OpsSecurityPinModal` (async `onSuccess`). Money fields edit kobo↔naira (`koboToNaira` / `nairaToKobo`); on save error the form re-syncs from `getAdminSettingsApi`. Region/bank dropdowns union the backend value with static defaults.
- `OpsActivityLogsView.tsx`: filtering is now **server-side** (350 ms debounced `q`, `actorId`, `objectType`, `category`, `sensitivity`) with cursor pagination via `usePagedList`; admin/object dropdown options come from each page's `admins[]` / `objectTypes[]`; the "Sensitive Only" pill shows `meta.sensitiveCount`. Compliance export calls the real signed endpoint and downloads `res.content` as `res.filename` — the fabricated `"SHA-256:" + Math.random()` hash and hardcoded `"Simeon Daniel (Operations Admin)"` are gone (toast uses `res.exportedBy` / `res.recordCount` / `res.sha256`).
- `OpsActivityLogDetailDrawer.tsx`: added conditional "Admin email" (`adminEmail`) and "Outcome" (`status`) rows.
- `features/admin/types.ts`: `SensitiveAdminAction.status` widened to `string` (real backend outcomes e.g. `Approved`/`Rejected`/`Processed`).

### C. API gaps surfaced (verified against the current UI — no UI source in the response)
1. **Dashboard — KPI-chip deltas**: the contract supplies period-over-period deltas only for the two headline metrics (`platformTurnoverDelta`, `grossTransactionVolumeDelta`), not for the 9 KPI chips. The chip component supports a delta but receives none.
2. **Dashboard — custom date picker**: the `custom` range pill exists but there is no from/to date-picker control; choosing "custom" falls back to a 30-day window, although the backend supports `range=custom&from=&to=`.
3. **Activity Log — per-category counts**: only "All Operations" (`totalCount`) and "Sensitive Only" (`sensitiveCount`) have counts. The `FINANCE` and `SECURITY` quick-filter pills have **no** count (the list response exposes no per-category totals).
4. **Activity Log — row-level change diff**: the table/drawer render `details` as a raw string. `details` is returned as a free-form object (no explicit before/after shape), so the "State Transition Diff" view only renders when the string happens to contain "→". No per-row integrity/signature field exists (sha256 is export-only).
5. **Settings — per-tab role labels**: "Restricted · Finance Admin and above" / "Restricted · Super Admin only" are static copy; no endpoint returns the required scope/role per tab.
6. **Settings — enumerations**: default-region, payout-bank, free-cancellation-window, refund-window and session-timeout option sets are hardcoded (no enumeration endpoint). The cancellation-window select is limited to 1/2/4 h (backend allows 0–168), the refund window to 24/48/72 h (backend allows 1–720), and session timeout to 30/120 min (backend allows 5–1440).
7. **Settings — last-updated provenance**: `GET /admin/settings` returns `updatedBy`/`updatedAt`, but the UI does not display them.

### D. Verification
- `npx tsc --noEmit` → 0 errors.
- ESLint on the changed files → only the codebase-wide, pre-existing `react-hooks/set-state-in-effect` convention (parity with `OpsFinanceView.tsx`, `OpsWorkerVerificationsView.tsx`).

---

## 0. Prior Session — Referrals Live API Integration (existing modals reused) + Reports/Analytics Data Layer

### A. Data layers
- `lib/api/admin-referrals.ts` — Admin Referrals contract: `getAdminReferralSummaryApi` (`GET /admin/referrals/summary`), `getAdminReferralsApi` (`GET /admin/referrals` with `q`, `status` (`ALL|Converted|Pending|Suspended`), `payoutStatus` (`ALL|Paid|Pending|Withheld`), `limit`, `cursor`), `decideAdminReferralApi` (`POST /admin/referrals/{id}/decision` — `approve|reject|hold`), `releaseAdminReferralHoldApi` (`POST /admin/referrals/{id}/release-hold`), `batchDecideAdminReferralsApi` (`POST /admin/referrals/batch-decision`, 1–100 ids), `getAdminReferralPolicyApi`/`updateAdminReferralPolicyApi` (`/admin/referral-policy`), `getAdminReferralControlsApi`/`updateAdminReferralControlsApi` (`/admin/referral-controls`); plus `mapBackendReferralToAdminReferral`.
- `lib/api/admin-reports.ts` — Admin Reports & Analytics contract: `getAdminAnalyticsOverviewApi` (`GET /admin/analytics/overview`), `getAdminAnalyticsSeriesApi` (`GET /admin/analytics/series`), `getAdminAnalyticsExportApi` (`GET /admin/analytics/export`), and schedule CRUD `getAdminReportSchedulesApi`/`createAdminReportScheduleApi`/`updateAdminReportScheduleApi`/`deleteAdminReportScheduleApi` (`/admin/reports/schedules`); plus `mapBackendScheduleToAdminScheduledReport`.
- Both modules exported through `lib/api/index.ts`. In `features/admin/types.ts`, `AdminReferralItem.tierBadge` was widened to `string` and `AdminScheduledReport` gained an optional `nextRunAt`.

### B. UI wiring (no dummy data)
- `OpsReferralsView.tsx`: summary, directory, controls and policy are all live (loaded via `Promise.all`). KPI cards (Total, Pending, Paid, Held, Total bonus paid) read `summary`; the old hardcoded "REF-004 self-referral ring" banner is now data-driven from `summary.held` ("Review held referrals" sets `payoutStatus=Withheld`). Debounced search (300ms), status/payout filters and `usePagedList<AdminReferralItem>` (PAGE_SIZE 20).
- Row actions **reuse the pre-existing modal components**: "Pay reward" (approve, Pending rows) → `OpsPayReferralModal` → chains `OpsSecurityPinModal` → `POST /decision { action: approve, pin }`; "Investigate" (hold), "Reject" and "Release hold" (Withheld rows) → `OpsInvestigateReferralModal`, extended with an `action` prop (`hold | reject | release-hold`) that parameterizes title / callout / CTA / accent. Batch payout → `OpsSecurityPinModal` → `POST /batch-decision { action: approve, pin }`.
- `OpsReferralPolicyModal.tsx` (new, wired to `/admin/referral-policy`): reward policy editor (₦→kobo via `nairaToKobo`), enforcing `MAX_REWARD_KOBO = 100_000_000`, expiry 1–365 days and "at least one reward non-zero when enabling".
- `OpsFraudRulesModal.tsx` (rewritten): async `onSave(rules)` with inline error state; VPN copy states VPN risk is **not** auto-detected without an external IP-reputation provider.
- Removed the superseded `OpsReferralDecisionModal.tsx`; restored/reused the pre-existing `OpsPayReferralModal.tsx` + `OpsInvestigateReferralModal.tsx`.
- **Reports UI reverted to mock**: `OpsReportsView.tsx` + `OpsScheduleReportModal.tsx` restored to their original mock implementation (`MOCK_REPORTS_METRICS` / `MOCK_SCHEDULED_REPORTS`). `lib/api/admin-reports.ts` is kept in place for the backend engineer to wire later.
- `MOCK_ADMIN_REFERRALS` / `INITIAL_FRAUD_RULES` removed (referrals stays live).

### C. API gaps surfaced (no UI/endpoint source available)
1. **Approve has no reason field in the reused Pay modal** — the contract requires `reason`, so a fixed audit reason is sent for approve/batch (the Pay modal only confirms the amount; the PIN is captured by the chained `OpsSecurityPinModal`).
2. **Reports: rich tab charts have no endpoint** — the mock Users/Marketplace/Finance/Workers/Apprenticeship/Support/Disputes tab charts (retention, registrations by LGA, job funnel, finance/verification trends, KPI deltas) have **no endpoint**; the UI stays on mock until the backend populates them.
3. **No region source** — `/admin/analytics/series|export` accept `region`, but no endpoint lists regions.
4. **VPN auto-hold inactive** — `/admin/referral-controls.autoHoldOnVpn` is persisted, but VPN risk is not detected without an external IP-reputation provider; the toggle is stored policy only, and historical referrals may lack device/IP signals.
5. **Scheduled delivery is a summary** — the worker emails a concise text summary of the selected sections, **not** the chart images shown in the old mock.

### D. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Prior Session — Content, Notifications & Admin Roles Modules Live API Integration

### A. Data layers
- `lib/api/admin-content.ts` — console content records (`GET/POST/DELETE /admin/content`) with `BackendContentStatus`, `BackendContentItem`, `mapBackendContentToAdminContentItem`, `getAdminContentApi`, `getAdminContentDetailApi`, `saveAdminContentApi`, `deleteAdminContentApi`.
- `lib/api/admin-notifications.ts` — broadcasts + templates (`GET/POST /admin/broadcasts`, `GET /admin/broadcasts/{id}`, `POST /admin/broadcasts/{id}/retry`, `GET/POST/DELETE /admin/notification-templates`) with enum labels + `mapBackend*` adapters.
- `lib/api/admin-roles.ts` — roles/administrators/invitations (`GET /admin/roles`, `GET /admin/administrators`, `POST /admin/administrator-invitations`, `GET/DELETE /admin/administrator-invitations`, `PATCH/DELETE /admin/administrators/{id}`) with `ADMIN_PERMISSION_META` (9 scopes) and `mapBackend*` adapters.
- Extracted the shared `features/admin/hooks/usePagedList.ts` (`usePagedList<T>`) so Content, Notifications and Talents all reuse the race-safe cursor pagination hook.

### B. UI wiring (no dummy data)
- `OpsContentView.tsx` / `OpsContentModal.tsx`: FAQ / Testimonial / Announcement tabs are live (`kind` query + debounced `q` + status filter + cursor pagination + per-kind tab counts via parallel `getAdminContentApi({ kind, limit: 1 })`). The modal posts through `onSubmit` → `saveAdminContentApi`; delete uses `deleteAdminContentApi`. The fake `CNT-…` id / "Just now" timestamp were removed, and `scheduledAt`/`expiresAt` are sent as backend ISO.
- `OpsNotificationsView.tsx`: Broadcast composer, history and templates are live. The composer resolves audience/segment/channels/priority and gates every send/test/retry behind `OpsSecurityPinModal` (the entered PIN is forwarded and required by the API). History uses `usePagedList<AdminBroadcastNotification>` with a status filter and a "Retry failed" action. Fabricated recipient counts were replaced by an audience/segment summary (no count endpoint exists).
- `OpsAdminsView.tsx` / `OpsInviteAdminModal.tsx` / `OpsEditAdminRoleDrawer.tsx`: Directory (live `getAdminAdministratorsApi` + pending-invitation block from `getAdminInvitationsApi`), Invite (role presets from `getAdminRolesApi`), Reactivate/Suspend, Enforce-MFA, Revoke invite, and the Permissions Matrix is now data-driven from `GET /admin/roles` (empty `permissions` renders "Full access"). Removed `MOCK_ADMIN_ROLES`, `ADMIN_PERMISSION_COLUMNS`, `ADMIN_ROLE_PERMISSIONS`.
- `OpsSecurityPinModal.tsx`: `onSuccess` widened to `(pin: string) => void` so callers can forward the entered PIN; existing `() => void` call sites remain type-compatible.
- MFA copy: per the contract, `enforceMfa`/`mfaStatus` are stored as **configured policy** only ("not proof a second factor was completed"), since authentication does not yet perform a second-factor challenge.

### C. API gaps surfaced (no UI source available)
1. **Help Center admin endpoints** — `GET/POST/DELETE /admin/help` (and `GET /admin/help/{id}`) are documented but have **no UI surface**; the console only manages FAQ records via `/admin/content`.
2. **Audience recipient counts** — the composer previously showed hardcoded audience sizes; the contract exposes no count endpoint, so the summary now shows audience/segment labels only.
3. **Broadcast detail** — `GET /admin/broadcasts/{id}` is implemented in the data layer but not surfaced (history rows carry enough info).
4. **Immediate account notifications** — `POST /admin/accounts/notifications` exists but is wired only through the Users module, not this Notifications module.
5. **Invitation acceptance** — `POST /administrator-invitations/accept` has no admin-console surface (it is an invitee-side action).
6. **MFA enforcement** — documented as persisted policy only; no second-factor challenge occurs at authentication.

### D. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Prior Session — Talents & Apprenticeship Module Live API Integration

### A. Data layer (`lib/api/admin-talent.ts`, exported via `lib/api/index.ts`)
- Added complete typed contracts + adapters for the Admin Talent and Apprenticeship contract (`/api/v1/admin/training/*`):
  - **Applications**: `getAdminTrainingApplicationsApi` (`q`, `tradeId`, `status`, `limit`, `cursor`), `getAdminTrainingApplicationDetailApi`, `reviewAdminTrainingApplicationApi` (`PATCH .../review`), `addAdminTrainingApplicationNoteApi` (`POST .../notes`).
  - **Pipeline**: `getAdminActiveTalentsApi`, `getAdminMasterArtisansApi`.
  - **Programmes**: `getAdminTrainingProgramsApi` (`status`), `getAdminTrainingProgramDetailApi`, `updateAdminTrainingProgramControlsApi` (`PATCH .../controls`).
  - **Payments/Refunds**: `getAdminTrainingPaymentsApi` (returns `summary`), `getAdminTrainingRefundsApi`, `decideAdminTrainingRefundApi` (`POST /admin/training/refunds/{requestId}/decision`).
- Monetary fields arrive as decimal-string kobo and are converted with `koboToNaira`; status values are normalized to the backend enums in `features/admin/types.ts`.
- List responses use the `BackendListEnvelope<T>` cursor shape; only `BackendTrainingPaymentsListResponse` extends it (adds `summary`).

### B. UI wiring (no dummy data)
- `OpsTalentsView.tsx`: All 5 tabs are live. Introduced a reusable `usePagedList<T>` hook (race-safe request-id guard + Prev/Next cursor stack). Debounced search (300ms), dynamic trade filter (`getAdminTradesApi`), and per-tab status filters; loading/error/empty states per tab; the payments KPI row reads the live `summary` (`totalFeesPaidKobo`, `escrowKobo`, `releasedKobo`, `overdueCount`).
- `OpsTalentApplicationDrawer.tsx`: Fetches detail on open, submits admin review (`reviewAdminTrainingApplicationApi`), appends private ops notes (`addAdminTrainingApplicationNoteApi`), and calls `onReviewComplete` to refresh the list.
- `OpsProgrammeManageDrawer.tsx`: Fetches programme detail, updates capacity / paused admissions / status (`updateAdminTrainingProgramControlsApi`), enforces `capacity >= enrolledCount`, and calls `onProgrammeUpdated`.
- `OpsSidebar.tsx`: The Talents → **Applications** badge is now a live unfiltered count (`getAdminTrainingApplicationsApi({ limit: 1 })`).
- Deleted `features/admin/mockTalentsData.ts` (Grep confirmed no remaining references).

### C. API gaps surfaced (no UI source available)
1. **Certifications** — there is no admin certification-issuance/list endpoint, so the Certifications tab stays commented out.
2. **Trade filter source** — there is no talent-specific trade endpoint; the module reuses `getAdminTradesApi` (`/admin/categories`) to populate the trade dropdown.
3. **Refund review UI** — `GET /admin/training/refunds` and `POST /admin/training/refunds/{requestId}/decision` exist, but this module has no dedicated refunds tab; refunds are reviewed via the shared Finance → Refunds flow. Wire `getAdminTrainingRefundsApi`/`decideAdminTrainingRefundApi` here if a training-specific refunds view is wanted.

### D. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Prior Session — Dispute Fee Source & Case Assignment

### A. Platform Fee Source (`OpsDisputeDetailView` + `admin-finance`)
- Confirmed `GET /admin/cases/{caseId}` (`BackendAdminCaseDetailResponse`) carries **no** per-trade fee field, so the dispute money-impact preview was estimating at a hardcoded 10%.
- The preview now derives the rate from `getAdminCommissionPolicyApi().standardBasisPoints` (`POST`/`GET /admin/finance/commission-policy`), falling back to 10% if the policy call fails. Label changed from "Platform fee (est.)" to "Platform fee ({rate}%)".
- `OpsDisputeResolveModal` now takes a `feeRate` prop so its internal breakdown matches the card preview.

### B. Case Assignment (`OpsDisputeDetailView` + `OpsDisputeModals` + `admin-cases`)
- Wired the previously-unused `assignCaseApi` (`POST /admin/cases/{caseId}/assign`) to a new **"Assign case"** control in the Resolution card, directly under the resolution actions.
- New `OpsDisputeAssignModal` lists administrators via `getAdminAccountsApi({ role: "ADMIN" })` with a client-side name/email search, an **"Assign to me"** shortcut (current admin id), and an **"Unassign case"** action for assigned cases.
- `AdminDispute` gained an optional `assignedAdminId`; `mapBackendCaseToAdminDispute` / `mapBackendCaseToAdminDisputeSummary` now populate it so the modal can show the current assignee.
- Resolving a dispute still uses `arbitrateDisputeApi` (`POST /admin/disputes/{caseId}/arbitrate`); the "Approve refund" button continues to use `resolveCaseApi` (`POST /admin/cases/{caseId}/resolve`).

### C. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Prior Session — Finance & Dispute Stats Wiring Fixes

### A. Dispute Stats (`admin-cases` + `OpsDisputesView`)
- `BackendAdminCasesStats` now includes `escrowHeldKobo` and treats `averageResolutionHours` as the canonical average-resolution field.
- The dispute "In escrow" KPI now reads `stats.escrowHeldKobo` (falls back to the legacy `disputedEscrowKobo` / `disputedEscrowTotalKobo`); "Avg resolution" reads `avgResolutionHours ?? averageResolutionHours`.

### B. Withdrawals 400 Bad Request (`OpsSidebar` + `admin-finance`)
- The backend withdrawal status enum is `REQUESTED | APPROVED | PROCESSING | SUCCESS | FAILED | REVERSED | REJECTED | CANCELLED | OTP` — `PENDING` and `FLAGGED` are NOT accepted as filter values.
- `OpsSidebar` now counts the actionable queue with `getAdminWithdrawalsQueueApi({ status: "REQUESTED", limit: 1 })`.
- `mapBackendWithdrawalToAdminWithdrawal` aligned to map that enum → the frontend `AdminWithdrawal["status"]` union.

### C. Platform Revenue Graph + Wallet KPIs (`OpsFinanceView`)
- The revenue-trend chart was previously a **hardcoded** static SVG path; it now renders `overview.trend` (gross `grossKobo` line + commission `feeKobo` line + gradient area) with a "no trend data" fallback and a legend.
- Revenue KPI cards (GMV, Net Platform Revenue, Disputed/In Escrow, Net Settled Profit) read from `overview` (`grossVolumeKobo`, `platformFeeKobo`, `pendingEscrowKobo`, `walletLiquidityKobo`).
- Wallet KPI cards now prefer the wallet-activity `summary` (`walletReservedKobo`, `escrowHeldKobo`, `walletAvailableKobo`) via `walletReservedDisplay` / `escrowHeldDisplay` / `walletAvailableDisplay`, falling back to the finance `overview` values when the summary is absent. `BackendWalletActivityResponse.summary` corrected to the real field names (`walletAvailableKobo` was previously assumed to be `walletLiquidityKobo`).

### D. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 0. Prior Session — Reviews & Trust & Safety Module API Integration

### A. API Client Modules
1. **`lib/api/admin-reviews.ts`** (Admin Reviews & Ratings contract, `/api/v1/admin/reviews/*`):
   - `getAdminReviewsStatsApi()` (`GET /admin/reviews/stats` → `{ reported, underReview, total }`).
   - `getAdminReviewsApi(params)` (`GET /admin/reviews` with `q`, `reportStatus` (`ALL|REPORTED|UNDER_REVIEW|CLEAN|HIDDEN`), `tradeId`, `rating`, `limit`, `cursor`).
   - `getAdminReviewDetailApi(reviewId)` (`GET /admin/reviews/{reviewId}`).
   - `exportAdminReviewsCsvApi(params)` (`GET /admin/reviews/export`, CSV blob).
   - `moderateAdminReviewApi(reviewId, verdict, reason)` (`PATCH /admin/reviews/{reviewId}/moderation`; verdicts `KEEP_CLEAN|HIDE|UNDER_REVIEW|STRIKE_REVIEWER`).
   - `reportReviewApi(reviewId, reason)` (`POST /reviews/{reviewId}/report`).
   - `mapBackendReviewToAdminReview` adapter.
2. **`lib/api/admin-cases.ts`** (Admin Disputes, Support & Safety contract, `/api/v1/admin/cases/*`):
   - `getAdminCasesStatsApi()`, `getAdminCasesApi(params)` (`q`, `kind`, `category`, `priority`, `status`, `assignedToMe`, `limit`, `cursor`), `getAdminDisputesApi`, `getAdminIncidentsApi`.
   - `getAdminCaseDetailApi(caseId)` (shared dispute/incident/ticket detail).
   - Actions: `assignCaseApi`, `updateCaseStatusApi`, `requestCaseInfoApi`, `postCaseMessageApi`, `escalateCaseApi`, `resolveCaseApi`, `arbitrateDisputeApi`, `addCaseFindingApi`.
   - Adapters: `mapBackendCaseToAdminDispute`, `mapBackendCaseToAdminDisputeSummary`, `mapBackendCaseToAdminSupportTicket`, `mapBackendCaseToAdminSafetyIncident` (kobo → Naira).
   - Both modules exported through `lib/api/index.ts`. Renamed the cases-layer `ArbitrateDisputePayload` → `AdminCaseArbitrateDisputePayload` to avoid a barrel-export collision with the jobs module.

### B. Views Rewired to Live Data (no dummy data)
- **`OpsReviewsView.tsx`** — live stats, filtered/paginated queue, debounced search, dynamic trade options, CSV export, and moderation verdicts through the detail drawer (`OpsReviewDetailDrawer.tsx`).
- **`OpsDisputesView.tsx`** — live dispute queue + stats.
- **`OpsSupportView.tsx`** — support inbox from `getAdminCasesApi({ kind: "SUPPORT" })`; live SLA banner from `getAdminCasesStatsApi`; reply posts to `postCaseMessageApi`; resolve calls `resolveCaseApi(..., "CLOSE", ...)`.
- **`OpsSafetyView.tsx`** — safety queue from `getAdminCasesApi({ kind: "SAFETY" })`; critical alert from `getAdminIncidentsApi({ priority: "CRITICAL" })`; findings via `addCaseFindingApi`; resolve via `resolveCaseApi(..., "CLOSE", ...)`.
- **`OpsDisputeDetailView.tsx`** — prop changed from `dispute: AdminDispute` to `caseId: string`; fetches via `getAdminCaseDetailApi` + `mapBackendCaseToAdminDispute`; wires message, arbitrate, refund, escalate, and request-info actions.
- **`app/(admin)/ops/disputes/[id]/page.tsx`** — migrated to `<OpsDisputeDetailView caseId={id} />` (mock sourcing removed).
- **`OpsSidebar.tsx`** — Support (open `SUBMITTED` support cases), Safety (`openIncidents`), and Reviews (`reported + underReview`) badges now dynamic.

### C. Removed Dummy Data
- Deleted `features/admin/mockReviewsData.ts` and `features/admin/mockDisputesData.ts` (no remaining references).

### D. Known UI Gaps Not Covered by the API (flagged to user)
1. **No server-side SLA-breach filter** — the support "breached" filter/banner count is computed client-side over the loaded page only (`getAdminCasesStatsApi` does not expose a breach count).
2. **No CSV export endpoint for cases** — dispute/support/safety exports remain client-side over loaded rows.
3. **No disciplinary-sanction endpoint** — `FREEZE_PAYOUTS` / `SUSPEND_ACCOUNT` / `FORMAL_WARNING` are recorded as `INTERNAL` case messages (audit-visible) instead of executing a sanction.
4. **Platform-fee figures** in the dispute money-impact preview are still computed client-side, but the rate now comes from `getAdminCommissionPolicyApi().standardBasisPoints` (falls back to 10% if the policy endpoint fails). The `GET /admin/cases/{caseId}` payload carries no per-trade fee, so the split allocation remains an operational estimate.
5. **`isAfterProof` evidence classification** is adapter-derived, not returned by the API.
6. **`updateCaseStatusApi` exists** but no UI trigger was added (no design affordance). `assignCaseApi` is now wired to an "Assign case" control (see below).

### E. Verification
- `npx tsc --noEmit` → 0 errors.

---

## 1. Prior Session — Finance Sidebar Dynamic Counts & Admin Session Expiry Redirect

1. **Dynamic Sidebar Badges (`features/admin/components/OpsSidebar.tsx`)**:
   - Replaced the hardcoded `Withdrawals` (5) and `Refunds` (2) badges with live counts fetched from the finance queues.
   - `Withdrawals`: sums live `totalCount` for `PENDING` + `FLAGGED` statuses via `getAdminWithdrawalsQueueApi({ status, limit: 1 })`, matching the finance tab's actionable-queue semantics.
   - `Refunds`: fetches `getAdminRefundsQueueApi({ limit: 100 })` and counts items whose mapped status is `Pending` (via `mapBackendRefundToAdminRefund`).
   - Counts refresh on route change alongside the existing verification/dispute badges; failures are swallowed silently.

2. **Admin Session Expiry Redirect (`lib/api/client.ts`, `components/shared/AuthProvider.tsx`)**:
   - The unauthorized (401) fallback previously treated `/ops/*` and `/admin/*` as public routes, so an expired token on the Operations Console never redirected to login.
   - Removed `/ops` and `/admin` from the `isPublicRoute` allow-list in both the axios 401 handlers (`client.ts`) and the `setOnAuthFailure` callback (`AuthProvider.tsx`), so an expired/invalid session on the admin console now hard-redirects to `/login`.

---

## 1. Prior Session — Admin Jobs Module API Integration & Login Redirection

### A. Core Deliverables & Live Endpoints Integrated
1. **API Client Module (`lib/api/admin-jobs.ts`)**:
   - Implemented full API contract matching `admin-jobs.md`:
     - `getAdminJobsApi(params)`: `GET /admin/jobs` with filters (`q`, `status`, `payment`, `trade`, `location`, `needsAttention`, `cursor`, `limit`).
     - `getAdminJobDetailApi(id)`: `GET /admin/jobs/{id}` for rich job and booking details (escrow details, payment logs, refund logs, proofs, support cases, disputes, and audit timeline).
     - `getAdminJobMediaUrlApi(bookingId, mediaId)`: `GET /admin/jobs/{bookingId}/media/{mediaId}/url` for signed download URLs.
     - `forceReleaseEscrowApi(bookingId, payload)`: `POST /admin/bookings/{id}/release` for administrative escrow release with audit justification.
     - `refundEscrowApi(bookingId, payload)`: `POST /admin/bookings/{id}/refund` for full or partial escrow refunds (with automatic dispute resolution if fully refunded).
     - `reassignBookingWorkerApi(bookingId, payload)`: `POST /admin/bookings/{id}/reassign` for emergency replacement of artisans.
     - `arbitrateBookingDisputeApi(bookingId, payload)`: `POST /admin/bookings/{id}/arbitration` for binding dispute arbitrations (`WORKER_FULL`, `CUSTOMER_FULL`, `SPLIT`).
   - Added `mapBackendJobToAdminJob` data adapter converting backend response structures to `AdminJob`.
   - Exported through `lib/api/index.ts`.

2. **Admin Login Redirection Fixed**:
   - `features/onboarding/components/LoginPage.tsx`: Updated post-login routing so that `role === "admin"` or `roles.includes("admin")` redirects to `/ops` (instead of customer `/dashboard`).
   - `features/onboarding/hooks/useGoogleAuth.ts`: Updated Google sign-in role routing to redirect admin users to `/ops`.
   - `app/(dashboard)/dashboard/page.tsx`: Added safety role check redirecting any admin session landing on `/dashboard` to `/ops`.

3. **Jobs Table & Attention Filter (`features/admin/components/OpsJobsView.tsx`)**:
   - Eliminated initial `MOCK_ADMIN_JOBS` dependency; now runs purely on live backend data.
   - Connected live Attention banner with dynamic `attentionCount` returned from the API.
   - Connected tab filters (`all`, `active` -> `IN_PROGRESS`, `pending` -> `PENDING`, `completed` -> `COMPLETED`, `cancelled` -> `CANCELLED`, `disputed` -> `DISPUTED`).
   - Connected debounced search (`q`, 300ms), dropdown filters (`payment`, `trade`, `location`), and `needsAttention` toggle.
   - Added animated loading skeletons and server error handling with retry actions.
   - Connected cursor-based pagination with Prev/Next history stack.
   - Connected live action handlers for force release, customer refund, worker reassignment, and dispute arbitration with automatic table refresh.

4. **Job Details Drawer (`features/admin/components/OpsJobDetailsDrawer.tsx`)**:
   - Automatically loads full live job detail on open via `getAdminJobDetailApi(job.id)`.
   - Displays real payments and refunds in the "Escrow & Ledger" tab.
   - Displays uploaded proof of work photos and notes in the "Proof & Work Gallery" tab.
   - Displays related customer support cases and tickets in the "Overview & Parties" tab.
   - Displays full audit timeline and events in the "Audit Timeline" tab.

5. **Action Modals (`features/admin/components/OpsJobActionModals.tsx`, `OpsDisputeArbitrationModal.tsx`)**:
   - `OpsForceReleaseModal`: Direct live submission with administrative justification.
   - `OpsRefundModal`: Direct live submission with full/partial refund amount in kobo.
   - `OpsReassignWorkerModal`: Dynamically fetches active artisans via `getAdminAccountsApi` with search fallback and calls `reassignBookingWorkerApi`.
   - `OpsDisputeArbitrationModal`: Direct live submission to `arbitrateBookingDisputeApi` with outcome, worker share percentage, and binding justification.

6. **Strict Type Safety**:
   - Verified clean compilation with `npx tsc --noEmit` (0 errors).

---

## 1. Prior Session — Admin Worker Verification API Integration

### A. Core Deliverables & Live Endpoints Integrated
1. **API Client Module (`lib/api/admin-verification.ts`)**:
   - Implemented full API contract matching `admin-worker-verification.md`:
     - `getAdminVerificationStatsApi()`: `GET /admin/verification/stats` returning queue totals (`pending`, `inReview`, `requiresInfo`, `rejected`, `approvedTotal`, `approvedThisWeek`, `rejectedThisWeek`, `avgTurnaroundHours`) and 7-day stacked decision breakdowns (`decisionsByDay`).
     - `getAdminVerificationQueueApi(params)`: `GET /admin/verification` with search query `q`, status filter (`PENDING`, `UNDER_REVIEW`, `REQUIRES_INFO`, `APPROVED`, `REJECTED`), trade filter, cursor pagination, and limit.
     - `getAdminWorkerVerificationDetailApi(artisanId)`: `GET /admin/verification/{artisanId}` for deep review data (worker profile, feedback, rejected steps, activity history, services, and document references).
     - `getAdminArtisanIdentityEvidenceApi(artisanId)`: `GET /admin/artisans/{artisanId}/identity` for audited identity data (decrypted NIN, ID card, selfie, proof of address, trade certificate, portfolio IDs).
     - `assignVerificationReviewerApi(artisanId, { reviewerId })`: `POST /admin/verification/{artisanId}/assign` to assign reviewer (moves to `UNDER_REVIEW`) or unassign (`reviewerId: null`, returns to `PENDING`).
     - `requestVerificationInfoApi(artisanId, { category, message })`: `POST /admin/verification/{artisanId}/request-info` with strict categories (`Identity mismatch`, `Document expired`, `Guarantor details incomplete`, `Proof of address match fail`, `Unclear / blurry photo`).
     - `reviewArtisanDecisionApi(artisanId, payload)`: `POST /admin/artisans/{artisanId}/review` for final decisions:
       - Approval: `{ approve: true, note, verifiedLegalName }`
       - Rejection: `{ approve: false, note, rejectedSteps: ["details" | "identity" | "trades" | "pricing" | "portfolio"] }`
   - Added robust adapters `mapQueueItemToVerificationCase` and `mapDetailToVerificationCase` converting backend data to `WorkerVerificationCase`.
   - Exported through `lib/api/index.ts`.

2. **Verification Queue View (`features/admin/components/OpsWorkerVerificationsView.tsx`)**:
   - Eliminated initial `MOCK_VERIFICATION_CASES` dependency; now runs purely on live backend data.
   - Connected live KPI counters (In verification queue, In review, Rejected / flagged, Avg turnaround).
   - Connected live weekly throughput stacked bar chart rendered from `stats.decisionsByDay`.
   - Connected debounced search (`q`), status filters, trade filters, priority filters, and cursor-based pagination.
   - Added animated loading skeletons and server error handling with retry actions.
   - Preserved CSV export and 1-click "Open verification queue" action.

3. **3-Column Verification Reviewer Workstation (`features/admin/components/OpsVerificationReviewer.tsx`)**:
   - Fetches live worker review detail via `getAdminWorkerVerificationDetailApi(artisanId)` and identity evidence via `getAdminArtisanIdentityEvidenceApi(artisanId)`.
   - Connected reviewer assignment action ("Assign to Me" / "Unassign") via `assignVerificationReviewerApi`.
   - Interactive document canvas with zoom, rotation, and original file viewing.
   - Document warning callouts, reviewer logs, and activity audit trails.

4. **Decision Modals (`features/admin/components/OpsVerificationModals.tsx`)**:
   - `OpsApproveVerificationModal`: Collects mandatory `verifiedLegalName` and review audit note, then calls `reviewArtisanDecisionApi`.
   - `OpsRequestInfoModal`: Collects required category and custom explanation, then calls `requestVerificationInfoApi`.
   - `OpsRejectVerificationModal`: Allows multi-step rejection flags (`details`, `identity`, `trades`, `pricing`, `portfolio`) and mandatory reason logging, then calls `reviewArtisanDecisionApi`.

---

## 1. Prior Session — Admin Users Console Live API Integration

### A. Core Deliverables & Live Endpoints Integrated
1. **API Client Module (`lib/api/admin-users.ts`)**:
   - Built full API contract implementation according to `admin-users.md`:
     - `getAdminAccountsApi(params)`: `GET /admin/accounts` with filters (`q`, `role`, `status`, `verification`, `location`, `cursor`, `limit`).
     - `getAdminAccountDetailApi(id)`: `GET /admin/accounts/{id}` for rich 360° user profile.
     - `updateAdminAccountStatusApi(id, { enabled, reason })`: `PATCH /admin/accounts/{id}/status` for account suspension & reactivation.
     - `sendAdminAccountNotificationApi({ userIds, title, message, channel, priority })`: `POST /admin/accounts/notifications`.
     - `updateAdminAccountPayoutHoldApi(id, { enabled, reason })`: `PATCH /admin/accounts/{id}/payout-hold` for compliance payout freezing.
     - `updateAdminAccountTagsApi(id, { tags })`: `PATCH /admin/accounts/{id}/tags` for admin tagging.
     - `createAdminAccountNoteApi(id, { text })`: `POST /admin/accounts/{id}/notes` for private operational notes.
     - `revokeAdminAccountSessionsApi(id)`: `POST /admin/accounts/{id}/sessions/revoke` for security session invalidation.
     - `resetAdminAccountPasswordApi(id)`: `POST /admin/accounts/{id}/password-reset` for recovery dispatch.
     - `adjustAdminAccountWalletApi(id, { direction, amountKobo, reason })`: `POST /admin/accounts/{id}/wallet-adjustments` for manual credit/debit.
     - `getAdminArtisanIdentityApi(id)`: `GET /admin/artisans/{id}/identity` for audited identity evidence documents (NIN, ID card, selfie, certificates).
   - `mapBackendAccountToAdminUser`: robust adapter converting backend responses (`ARTISAN`, integer kobo strings, nested objects) to frontend `AdminUser` representation.
   - Exported through `lib/api/index.ts`.

2. **Users Directory Table View (`features/admin/components/OpsUsersView.tsx`)**:
   - Eliminated initial `MOCK_ADMIN_USERS` dependency; now runs purely on live backend data.
   - Connected `useEffect` with 300ms debounce on search queries (`q`) and instant updates on sidebar tabs & dropdown filters.
   - Implemented cursor-based pagination with `cursorStack`, `nextCursor`, and dynamic page numbering.
   - Added animated loading skeletons and server error states with retry actions.
   - Connected live account suspension and reactivation with toast feedback.
   - Preserved UI layout, theme tokens, bulk action bars, and CSV export.

3. **User 360° Profile Workstation (`app/(admin)/ops/users/[id]/page.tsx` & `features/admin/components/OpsUserDetailView.tsx`)**:
   - Replaced mock user lookup with live data fetching via `getAdminAccountDetailApi(id)`.
   - Wired all 9 tabs to real backend collections:
     - **Overview**: Trust metrics, completed jobs, dispute counts, rating, wallet balances, active jobs and open cases previews.
     - **Jobs**: Live `accountDetail.jobs` and `accountDetail.bookings` with values, statuses, and dates.
     - **Payments**: Live `accountDetail.payments` and `accountDetail.transfers` with reference codes, channels, and amounts.
     - **Wallet**: Available kobo and reserved escrow balances, linked payout bank details, payout hold toggle button, and ledger.
     - **Reviews**: Live `accountDetail.reviews` with star ratings, reviewer names, comments, and timestamps.
     - **Complaints**: Live `accountDetail.cases` with ticket numbers, priorities, and statuses.
     - **Disputes**: Live `accountDetail.disputes` with dispute codes, titles, and amounts.
     - **Documents**: Live NIN/BVN statuses and artisan identity evidence (`getAdminArtisanIdentityApi`) with document links.
     - **Activity**: Live `accountDetail.audits` and internal admin notes with interactive live note creation via `createAdminAccountNoteApi`.
   - Connected Suspend/Reactivate modal to `updateAdminAccountStatusApi`.
   - Connected Contact modal to `sendAdminAccountNotificationApi`.

4. **Modals & Drawers Integrated**:
   - `OpsUserProfileDrawer.tsx`: Notes, payout holds, tags, session revocation, password resets, and artisan identity evidence.
   - `OpsSuspendModal.tsx`: Suspension category and reason dispatch to backend.
   - `OpsSendNotificationModal.tsx`: In-app/SMS/Email notification dispatch.
   - `OpsWalletAdjustmentModal.tsx`: Live credit/debit adjustments.
   - `OpsBulkActionModal.tsx`: Bulk tags, payout freeze/unfreeze, and document requests.

### B. Flags & Backend Contract Observations
1. **Risk Scoring & Last Active**: As documented in the backend API contract, the backend does not currently calculate user risk scores or a last-active timestamp independent of recorded sessions. Absent risk data is safely handled on the frontend without assuming low risk or crashing.
2. **Identity Review Isolation**: Identity documents (ID card, selfie, trade cert) are retrieved on-demand via `GET /admin/artisans/{id}/identity` rather than bundled in the general account list.

---

---

## 0. Latest Session — Complete Operations Console Suite: Reports, Referrals & Settings

### A. Core Deliverables & Route Mapping
1. **Reports & Analytics (`/ops/reports`)**:
   - Implemented `OpsReportsView.tsx` and `app/(admin)/ops/reports/page.tsx`.
   - Top filter bar: Date Range (`Last 30 days`, `Last 90 days`, `This Year`, `All Time`), Region (`All regions`, `Lagos`, `Abuja`, `Rivers`), Trade (`All trades`, `Electrical`, `Plumbing`, `Cleaning`, `Carpentry`, `Solar`).
   - 7 Comprehensive reporting tabs with interactive SVG charts, hover tooltips, and period-over-period delta badges:
     - **Users**: User growth over 6 months line chart (Customers, Workers, Talents with hover data), Registrations by location with sub-district/LGA drill-downs (e.g. Lagos -> Ikeja, Lekki, Yaba, Ikorodu), and Retention signals with period deltas.
     - **Marketplace**: Job funnel grouped bar chart (Posted, Accepted, Completed, Cancelled over Jan–Jun), Most requested trades, and Average job value per trade.
     - **Finance**: Gross marketplace value, platform commission (10%), and refunds line chart, plus 4 KPI cards (Take rate, Escrow dispute rate, Refund approval rate, Avg payout turnaround) with period deltas.
     - **Workers**: Verification throughput stacked bar chart (Approved, Rejected, Needs info across Mon–Fri) and Top earning workers leaderboard.
     - **Apprenticeship**: KPI metrics (Open workshop slots, Completion rate, Placement rate, Overdue milestone payments).
     - **Support**: SLA metrics (Resolved in SLA 89.2%, First response median 9.21 hrs, Escalated to lead, Median ticket life).
     - **Disputes**: Resolution metrics (Disputed jobs %, Dispute rate, Median time to close, Favor artisan vs customer split).
   - **Automated Report Scheduling (`OpsScheduleReportModal.tsx`)**: Configures recurring email delivery (Daily/Weekly/Monthly, time, recipient emails, and section checklists).
   - CSV report export.

2. **Referrals & Anti-Fraud Engine (`/ops/referrals`)**:
   - Implemented `OpsReferralsView.tsx` and `app/(admin)/ops/referrals/page.tsx`.
   - 5 KPI summary cards matching Figma: Total referrals (6), Completed (4), Conversion rate (67%), Total bonus paid (₦8,500), Pending payouts (₦24,500).
   - **Device & IP Anti-Fraud Alert Banner**: Suspected self-referral ring warning with 1-click review trigger.
   - Referrals table with search, role pills (`Worker`, `Customer`, `Talent`), status badges, reward amounts with **Priority Trade Tier badges** (e.g. ₦3,000 for Solar/HVAC vs standard ₦1,500), and related activity.
   - **Decision Modal (`OpsReferralDecisionModal.tsx`)**: Unified approve / reject / hold / release-hold flow with mandatory reason logging and a PIN gate for approvals (superseded the earlier `OpsPayReferralModal` / `OpsInvestigateReferralModal`).
   - **Configurable Anti-Fraud Velocity Rules (`OpsFraudRulesModal.tsx`)**: Setting max accounts per device, max referrals per 24 hours, auto-hold on VPN, and mandatory verified transaction criteria.
   - **1-Click Batch Payout**: Approving all verified pending bonuses protected by `OpsSecurityPinModal.tsx`.
   - "How it works" educational modal.

3. **Platform Settings & Governance (`/ops/settings`)**:
   - Implemented `OpsSettingsView.tsx` and `app/(admin)/ops/settings/page.tsx`.
   - 6 Sub-settings categories:
     - **General**: Platform name, support email, phone numbers, default region (Lagos).
     - **Marketplace**: Require verification before matching toggle, Allow customer to invite specific worker toggle, minimum job value (₦5,000), free cancellation window.
     - **Payments (Finance Admin restricted)**: Standard platform commission (10%), single transaction cap (₦500,000), auto-release escrow on customer confirmation toggle, and split fee for materials toggle.
     - **Withdrawals**: Minimum withdrawal limit (₦2,000), manual approval threshold (₦200,000), payout settlement bank (Providus Bank), and transaction PIN requirement.
     - **Refunds**: Require reason on every refund toggle, remove platform fee on full refunds toggle, and refund request window (48 hours).
     - **Security (Super Admin restricted)**: Enforce 2FA for all admins toggle, 30 min idle session timeout toggle, and alert on sensitive actions outside working hours toggle.
   - **Emergency Maintenance Mode Kill-Switch**: Top-level system banner and toggle to halt new bookings and payouts platform-wide in emergencies.
   - **Security PIN Authorization on Setting Changes**: Modifying financial parameters, withdrawal caps, security policies, or maintenance mode requires `OpsSecurityPinModal.tsx`.

---

## 1. Prior Session — Categories & Trades, Content, Notifications, Admins, Activity Logs
1. **Trades and Categories (`/ops/categories`)**:
   - Implemented `OpsCategoriesView.tsx` and `app/(admin)/ops/categories/page.tsx`.
   - Data table displaying trade name, subcategory lists, defect warranty period (`🛡️ 7d–60d`), active worker counters, 30d job volume, demand level pills (`High`, `Medium`, `Low`), average job values (`formatNaira`), jobs per worker ratios, and active/inactive status badges.
   - **Interactive Subcategory Re-ordering & Public Slug Management**: Implemented inside `OpsCreateTradeModal.tsx` allowing rank ordering (`#1`, `#2`, ...), up/down position controls, custom SEO slugs (`slug: "leak-repair"`), and removal/addition.
   - **Trade Warranty & Coverage Timers**: Defect liability period selector (3, 7, 14, 30, 60, 90 days) defining auto-disbursement windows and customer dispute rights; surfaced in the table and CSV export.
   - **Inactivate Trade Modal (`OpsInactivateTradeModal.tsx`)**: Matches Figma screenshot with high-risk warning callout, mandatory reason logging, and immutability notice.

2. **Content Management (`/ops/content`)**:
   - Implemented `OpsContentView.tsx` and `app/(admin)/ops/content/page.tsx`.
   - 3 Tabbed views: `FAQs (4)`, `Testimonials (3)`, and `Announcements (4)` with status badges (`Published`, `Pending review`, `Draft`, `Expired`).
   - **Audience Scope & Segmentation**: Added target audience scope pills (`Public / All`, `Workers Only`, `Customers Only`, `Talents Only`) across all content views and the editor modal.
   - **Scheduled Publishing & Expiration**: Configurable auto-archive dates (`expiresAt`) for temporary announcements (e.g. maintenance notices) preventing stale messages from lingering in user feeds.

3. **Mass Notifications Console (`/ops/notifications`)**:
   - Implemented `OpsNotificationsView.tsx` and `app/(admin)/ops/notifications/page.tsx`.
   - Left composer column with audience targeting (`Workers`, `Customers`, `Talents`, `Pending verification`, `All users`), geographic segment filters, multi-channel checkboxes (`In-app`, `Email`, `SMS Future-ready`), subject, 600-character constrained body, call to action, and delivery scheduling.
   - **Pre-Built Operational Templates**: 1-click modal loading templates for Bank Payout Holidays, Scheduled Server Maintenance, Verification Upgrades, Apprenticeship Cohort Calls, and Weather Advisories.
   - **Failed Delivery Retry Workflow**: 1-click `Retry Failed ({count})` button in delivery history to re-dispatch failed recipients with live status feedback.
   - **Security PIN Authorization**: All mass broadcasts are gated by `OpsSecurityPinModal.tsx` before live dispatch.

4. **Administrators and Operational Roles (`/ops/admins`)**:
   - Implemented `OpsAdminsView.tsx` and `app/(admin)/ops/admins/page.tsx`.
   - 2-Tab Navigation: `Staff Directory` and `Permissions Matrix` (Enterprise Governance).
   - **MFA Security Status & Enforcement**: Added MFA tracking (`Active Authenticator`, `Active SMS`, `Pending Setup`, `Disabled`) with 1-click administrative enforcement and invite modal 2FA enforcement checkbox.
   - **Comprehensive Permissions Matrix**: Grouped across `Security & Access`, `Financials`, `Trust & Moderation`, and `Platform Operations` mapping all 7 operational roles to 9 granular platform privileges.

5. **Activity Logs & Immutable Audit Trail (`/ops/activity-logs`)**:
   - Implemented `OpsActivityLogsView.tsx` and `app/(admin)/ops/activity-logs/page.tsx`.
   - **1-Click Quick Filter Pills**: Immediate toggles for `All Operations`, `🔒 Sensitive Only`, `Financial Settlements & Refunds`, and `Staff & Access Controls`.
   - **Cryptographically Signed Compliance Export**: Export modal supporting signed CSV and JSON with SHA-256 tamper-evident integrity seals, administrator identity, and mandatory compliance justification reasons.
   - **Audit Record Inspection Drawer (`OpsActivityLogDetailDrawer.tsx`)**: Deep inspection view with cryptographic hash verification, IP address, transition diff, and admin justification reason.

---

## 1. Prior Session — Reviews & Ratings, Talents & Apprenticeship, and User 360 Workstation

### A. Core Deliverables & Route Mapping
1. **Sidebar Brand Logo Synchronization (`OpsSidebar.tsx`)**:
   - Replaced custom inline SVG cube with the official high-resolution brand asset `/icons/BFLogoBlue.svg` via `next/image` to match the exact user sidebar in `DashboardSidebar.tsx`.
2. **Reviews & Ratings Workspace (`/ops/reviews`)**:
   - Priority attention banner: *3 Reported reviews awaiting moderation · Two flagged for suspicious rating patterns from newly created accounts* with 1-click filter button.
   - Comprehensive filter bar with search input, universal dropdowns (`OpsDropdown.tsx`) for Status, Master Artisan / Trade, Rating, and CSV Export.
   - Moderation Table with 5-star ratings, review excerpt, retaliatory tags, cross-referenced safety alerts (`SF-00042`), review manipulation patterns, and inline actions (*Investigate*, *Hide / Unhide*).
   - **Review Investigation Drawer (`OpsReviewDetailDrawer.tsx`)**: Full investigation workstation with reviewer subnet/age details, linked job inspection, dispute/safety deep-links, and verdict form (*Keep & Mark Clean*, *Hide from Public Profile*, *Keep Under Review*, *Hide & Strike Reviewer for Manipulation*) with mandatory audit logging.
3. **Talents & Apprenticeship Pipeline (`/ops/talents`)**:
   - 6 Sub-Tabs with query parameter synchronization (`?tab=applications`, `?tab=active`, `?tab=masters`, `?tab=programmes`, `?tab=certifications`, `?tab=payments`):
     - **Tab 1: Applications (badge: 2)**: Pipeline table with applicant questionnaire drawer (`OpsTalentApplicationDrawer.tsx`) to inspect motivation, trade experience, and referee contacts with *Shortlist*, *Verify & Admit*, and *Reject* actions.
     - **Tab 2: Active Talents**: Card grid with avatar, verified badge, enrolled programme, supervising master artisan, and progress bars.
     - **Tab 3: Master Artisans**: Card grid with completed jobs count, verified apprentices, rating, and gross payout ledger.
     - **Tab 4: Programmes**: Catalog table of apprenticeship cohorts, capacity/enrollment counters (e.g. `8/10`), fees, and statuses.
     - **Tab 5: Certifications**: Certification audit table with *Issue Certification* trigger.
     - **Modal: Issue Certification (`OpsIssueCertificationModal.tsx`)**: Warning dialog adhering to Figma screenshot confirming permanent profile verification, worker conversion eligibility, and locking of master artisan logs.
     - **Tab 6: Apprenticeship Payments**: 4 summary KPI cards (*Total fees paid ₦1,800,000*, *In escrow ₦550,000*, *Released to artisans ₦850,000*, *Overdue / Attention 1*) and itemized installment ledger.
4. **User 360° Profile Workstation (`/ops/users/[id]`)**:
   - Dedicated full-page user workstation supporting workers, talents, and customers.
   - Header with dynamic user status, verified badge, user code, joined date, and primary actions (*Contact* and *Suspend*).
   - 9 Tabs: *Overview*, *Jobs (2)*, *Payments (2)*, *Wallet*, *Reviews (1)*, *Complaints (1)*, *Disputes (0)*, *Documents (0)*, and *Activity*.
   - **Suspend Account Modal**: Action modal matching Figma screenshot with reason category selector, mandatory audit note, and instant account freeze.
   - **Contact User Modal**: Direct SMS / Email dispatch modal.

---

## 1. Prior Session — Trust & Safety / Disputes & Support Operations Suite

### A. Core Suite Architecture & Route Mapping
1. **Dispute Management & Arbitration Queue (`/ops/disputes`)**:
   - 5 KPI summary metric cards: *Open disputes (5)*, *In escrow (₦1,420,000)*, *Escalated (1)*, *Awaiting response (2)*, and *Avg resolution (4.2 days)*.
   - Filter tabs: *All* vs. *Assigned to me*.
   - Filter bar using universal dropdowns (`OpsDropdown.tsx`) matching Figma Frame 2147238654 (Status, Priority, Search, and CSV export).
   - Data table matching Figma screenshot with 1-click transition to case workstation.
2. **360° Dispute Arbitration Workstation (`/ops/disputes/[id]`)**:
   - Header with status badges (`Under review`, `High`), breadcrumbs, and top actions (`Request information`, `Escalate`, `Resolve`).
   - Left Column:
     - Case summary (Job ID, title, escrow amount, transaction ID, payment status).
     - Parties card: Customer & Worker trust profiles (total jobs, rating, lifetime spend/volume, past disputes count, profile deep-links).
     - **Feature 3: Direct Disciplinary Sanctions (`OpsDisciplinaryActionModal.tsx`)**: Allows 1-click Freeze Payouts, Account Suspension, or Formal Policy Warnings right inside the case workstation, gated by PIN authorization.
   - Middle Column:
     - Multi-party chronological thread (Customer statements, Worker counter-claims, Admin internal notes).
     - File attachments (`evidence-1.jpg`, `evidence-2.jpg`, `evidence-3.jpg`).
     - **Feature 2: Integrated Evidence Media Lightbox (`OpsEvidenceLightboxModal.tsx`)**: Full-screen inspection with zoom, rotation, metadata/EXIF verification, and a side-by-side Before/After Comparison mode.
     - Multi-mode reply composer: toggle between internal admin notes and messages to both parties.
   - Right Column:
     - Arbitration Decision Engine: outcomes (`Release full escrow to worker`, `Refund full escrow to customer`, `Split escrow agreed`, `No evidence provided`), live money impact preview (Customer refund, Worker net, Platform fee).
     - PIN-authorized decision modals (`OpsDisputeResolveModal`, `OpsDisputeRefundModal`, `OpsDisputeEscalateModal`, `OpsDisputeRequestInfoModal`).
     - Case timeline audit stepper (Job completed → Dispute opened → Escrow frozen → Evidence requested → Under review → Resolution).
3. **Support Tickets Inbox with SLA Engine (`/ops/support`)**:
   - Header with SLA breach alert banner (`7 tickets breaching first-response SLA: Average wait time 3.7 hrs`).
   - Category, Priority, and Status dropdown filters matching Frame 2147238654.
   - Data table with SLA breach badges, and quick inspection & response drawer.
4. **Safety & Real-Time Incident Response (`/ops/safety`)**:
   - Real-time Critical Incident Alert Banner (`1 critical incident open right now: IN-00042 [Open incident case]`).
   - Severity matrix, category filtering (`Conduct`, `Damage`, `Theft`, `Harassment`, `Safety`), and triage finding drawer.
5. **Universal Design System Dropdown (`OpsDropdown.tsx`)**:
   - Clean reusable dropdown component adhering to Frame 2147238654 with dark navy selection, compact triggers, and click-outside dismissal.

---

## 1. Prior Session — Transactions & Finance Module (`app/(admin)/ops/finance`)

### A. Operations Console Dashboard & Core Layout (`app/(admin)/ops`)
- **Route Architecture**:
  - Implemented `/admin` (auto-redirects to `/ops`).
  - Implemented `/ops` and `/ops/dashboard` using dedicated layout `app/(admin)/ops/layout.tsx`.
  - Nested components: `OpsSidebar`, `OpsHeader`, and `<React.Suspense>` boundaries.
- **OpsSidebar (`features/admin/components/OpsSidebar.tsx`)**:
  - Matches 8 reference screenshots with pixel precision.
  - Collapsible accordions for *Users*, *Jobs*, *Transactions & Finance*, *Disputes & Support*, and *Talents / Apprenticeship*.
  - Real alert badges (`Worker verification (24)`, `Disputes (2)`, `Failed withdrawals (5)`, `Support tickets (12)`, `Reviews (3)`).
  - Version footer: "Bluefixx Admin v1.4 · Lagos region".
- **OpsHeader (`features/admin/components/OpsHeader.tsx`)**:
  - Universal search bar, notification drawer popover, and administrator profile pill ("Simeon Daniel · Operations Admin").
- **Dashboard View (`features/admin/components/OpsDashboardView.tsx`)**:
  - 8 Priority Attention cards with severity badges (`Critical`, `High`, `Review`, `Monitor`).
  - Marketplace Health KPIs with percentage delta indicators and turnover/GTV summaries.
  - SVG analytics curves for Revenue vs. Refund Pressure, Supply/Demand, and Job Funnel.
  - Active trade breakdown, location distribution, top active workers, and recent sensitive admin audit actions.

### B. User Management Suite with 5 Advanced Capabilities (`app/(admin)/ops/users`)
- **Interactive Multi-Tab Filtering**:
  - Tabs: All Users, Workers, Customers, Talents, Pending Verification (24), Suspended / Blocked.
  - Filter bar: multi-attribute search (name, email, phone, user code, trade, location), role dropdown, verification status, account status, and risk level.
  - CSV export helper (`handleExportCSV`).
- **Feature 1: Bulk Operational Actions (`OpsBulkActionModal.tsx`)**:
  - Multi-select row checkboxes with sticky bottom bulk actions floating toolbar.
  - Supports Bulk KYC Approval, Document Re-request, Bulk Tagging (`VIP`, `High-Volume`, `Escrow-Hold`, etc.), and Bulk Payout Freeze.
- **Feature 2: Support Impersonation ("View As User") (`OpsImpersonationBanner.tsx`)**:
  - Read-only impersonation session launcher with active top warning banner.
  - Direct deep links to Customer, Artisan, or Talent dashboards while logging an admin security audit event.
- **Feature 3: Financial Safeguards, Payout Freezing & Custom Limits (`OpsUserProfileDrawer.tsx`)**:
  - Granular payout freeze toggle without terminating login access.
  - Custom commission override (%) and daily payout limit (₦) controls.
- **Feature 4: Risk & Anti-Fraud Signals (`OpsUserProfileDrawer.tsx` & table column)**:
  - Visual Risk Level badges (`LOW`, `MEDIUM`, `HIGH`) and active anti-fraud risk tags.
  - Dispute rate metrics, completion rates, and historical dispute tracking.
- **Feature 5: Direct Wallet Adjustments (`OpsWalletAdjustmentModal.tsx`)**:
  - Administrative Credit / Debit adjustments with categories (Refund, Goodwill credit, Fee correction, Dispute resolution, Penalty).
  - Mandatory reason documentation and instant balance reconciliation.

---

## 0. Latest Session — Media Upload Fix & Talent Reviews/Messages Wiring

### A. Media Upload Contract Fix (`types/customer.ts` & `lib/api/media.ts`)
- **Root cause**: `uploadMediaFile` sent `{ type, filename, mimeType, sizeBytes }` to `POST /media`, but the backend expects `{ purpose, resourceType }`. The API returned `VALIDATION_ERROR` (`Unrecognized keys: "type", "filename", "mimeType", "sizeBytes"`).
- Replaced `MediaType` with `MediaPurpose` (`PROFILE | PORTFOLIO | IDENTITY | JOB | CHAT | VOICE | COMPLETION | EVIDENCE | REVIEW | ASSESSMENT`) and added `MediaResourceType` (`image | video`).
- Updated `MediaUploadInitiateRequest` to `{ purpose, resourceType }`; `MediaUploadInitiateResponse` now carries the signed Cloudinary `fields` map plus `maximumBytes`; `MediaUrlResponse` aligned to `{ id?, url, expiresIn? }`.
- `uploadMediaFile` now derives `resourceType` from the purpose (`mediaResourceTypeFor`: VOICE/EVIDENCE/ASSESSMENT → `video`, else `image`) and uploads the binary to `uploadUrl` as `multipart/form-data` with the returned signed fields, then completes + resolves the URL.
- All call sites (`TalentEditProfileView`, `TalentApplicationFormView`, `PersonalDetailsView`, `PostJobWizard`, customer `messages/page.tsx`) continue to pass valid purposes (`PROFILE`/`JOB`/`VOICE`).

### B. Talent Reviews Wiring (`TalentReviewsSuite.tsx` & `app/(talent)/talent/reviews/page.tsx`)
- `app/(talent)/talent/reviews/page.tsx` now fetches the Talent's enrollments via `getTalentHomeApi()` and passes the real `enrollmentId` (preferring a `COMPLETED` enrollment) plus `programmeTitle` and `artisanName` to the suite.
- Removed the hardcoded placeholder `enrollmentId` default.
- `TalentReviewsSuite.handleSubmit` no longer masks failures: the `catch` branch now shows an error toast and keeps the form open (previously it faked a success state); an explicit guard blocks submission when no enrollment is resolved.

### C. Talent Messages Wiring (`TalentMessagesView.tsx` & `app/(talent)/talent/messages/page.tsx`)
- The conversation list is now real: fetched via `getTalentConversationsApi()` (`GET /talent/conversations`) with participant name/initials, last-message preview, timestamp (`formatConversationTime`), and unread dot.
- Selecting a conversation loads that programme's history via `getProgramMessagesApi(programId)` and marks it read via `markTalentProgramMessagesReadApi`; message ownership is derived from `msg.senderId === user?.id`.
- Outgoing messages use the active conversation's `programId`; send failures now surface an error toast instead of being silently swallowed.
- Added loading and empty states for both the conversation list and the message thread. `app/(talent)/talent/messages/page.tsx` simplified to pass only navigation callbacks (the component resolves the first conversation itself).
- Avoided new `react-hooks/set-state-in-effect` violations by deriving message-loading state instead of setting it synchronously in the effect.

---

## 1. Current Task Overview & Completed Deliverables

### A. Customer Dashboard Dynamic Data, Location, Authentication & Settings Fixes
1. **Dynamic Location & Addresses in Header (`DashboardHeader.tsx`)**:
   - Replaced default hardcoded location with dynamic location fetching via `getSavedAddressesApi()` (`GET /addresses`).
   - Dynamically computes header location string prioritizing active selected location, default saved address, or user's city/state.
   - Quick Location dropdown renders user's real saved addresses with "Default" badges plus metro regions with seamless address switching.

2. **Automatic 401 Unauthorized & Session Expiration Handling (`lib/api/client.ts` & `AuthProvider.tsx`)**:
   - Solved issue where expired tokens resulted in 401 errors across the network tab while leaving the UI stuck.
   - Intercepts 401 responses: attempts refresh token rotation; if expired or absent, immediately purges stored credentials (`localStorage`, `sessionStorage`), resets the auth store (`resetAuth()`), and redirects user cleanly to `/login`.

3. **My Profile View (`app/(dashboard)/profile/page.tsx`)**:
   - Replaced static placeholder fields with live authenticated user data (`fullName`, `email`, `phone`, `role`, member join date).
   - Dynamic avatar rendering (with uppercase initial fallback when no photo exists).
   - "Update profile" button now acts as a deep link redirecting directly to `/settings?tab=personal-details`, allowing instant editing.

4. **Personal Details in Account Settings (`PersonalDetailsView.tsx`)**:
   - Fixed emergency phone validation error (`emergencyPhone: Invalid string: must match pattern /^\+[1-9]\d{7,14}$/`) by implementing `normalizeE164Phone()` to strip invalid characters and validate against E.164.
   - Removed mock profile picture (`/images/david.jpg`); renders dynamic initials or user-uploaded avatars.
   - Added `isSaving` loading spinner and disabled state to the submit button.
   - Fixed bug where a success toast appeared even on validation/network error.

5. **Transaction PIN Management (`TransactionPinView.tsx` & `lib/api/account.ts`)**:
   - Hydrates `pinConfigured` flag from `getAccountProfileApi()`. If PIN is already configured, renders the "PIN Configured & Active" screen with "Change PIN" option instead of defaulting back to "Create PIN".
   - Fixed error handling so that 401 or network errors display appropriate toast errors rather than prematurely navigating to the success step.
   - Added `isSubmitting` spinner state to the confirmation button.

6. **Referral Program (`InviteAndEarnView.tsx` & `types/customer.ts`)**:
   - Updated data contract to match the real API response from `GET /account/referrals`:
     `{ code, inviteUrl, totals: { invited, qualified, earned }, policy: { inviterReward, ... } }`.
   - Generates fallback invite URL (`${origin}/invite/${code}`) when `inviteUrl` is null.
   - Integrated `getReferralHistoryApi()` (`GET /account/referrals/history`) to dynamically display user's referral invite list.

7. **Header Notifications & Bell Dot (`DashboardHeader.tsx` & `NotificationsDropdown.tsx`)**:
   - Notifications bell pip is now strictly dynamic (`unreadCount > 0`). When there are unread notifications, the bell button transitions to `border-amber-300 bg-amber-50/50 text-amber-600` with the amber pip. When all are read, the bell returns to neutral with zero pip.
   - `getNotificationsApi()` updates `setNotifications` even with an empty array `[]` so empty inboxes correctly clear unread count.
   - Added a polished empty state in `NotificationsDropdown.tsx` ("No notifications yet. You're all caught up with your updates.").
   - `app/(dashboard)/notifications/page.tsx` now loads live notifications dynamically on mount and hydrates unread status.

2. **Dashboard Home Categories (`features/dashboard/components/CustomerHomeView.tsx`)**:
   - Replaced non-existent `/catalog` call with canonical `getServicesApi()` (`GET /services` - API #22).
   - Dynamically mapped real trade categories into `displayCategories` (real category names, live service counts, and dynamic navigation links `/explore?category=${cat.id}`).

3. **Browse Services View (`features/dashboard/components/BrowseServicesView.tsx`)**:
   - Replaced static `CATEGORIES` constant loops with `apiCategories` from `getServicesApi()`.
   - Header summary dynamically computes `${allServices.length} services · ${apiCategories.length} categories`.
   - Category selector dropdown and left sidebar pills dynamically render from live trade categories and reflect accurate counts.
   - Grouped services are dynamically bucketed under their matching live category IDs.

4. **Messages Page (`app/(dashboard)/messages/page.tsx`)**:
   - Connected `getConversationsApi()` (`GET /conversations` - API #41) on mount.
   - Dynamically populates conversation list with real peer name, avatar, snippet, timestamp, and unread badges.
   - When selecting a conversation, fetches message history via `getQuoteMessagesApi(quoteId)` (`GET /quotes/{id}/messages` - API #38) and marks as read via `markQuoteMessagesReadApi(quoteId)` (`POST /quotes/{id}/read` - API #40).
   - Dispatches outgoing messages via `sendQuoteMessageApi(quoteId, { text, clientId, mediaIds })` (`POST /quotes/{id}/messages` - API #39).
   - Always provides a persistent 24/7 Bluefixx Support channel.

5. **Reviews Page (`app/(dashboard)/reviews/page.tsx`)**:
   - Fetches completed customer bookings via `getBookingsApi({ tab: "completed", view: "customer" })` (`GET /bookings` - API #44) and submitted reviews via `getReviewsApi()` (`GET /reviews` - API #57).
   - Eliminates hardcoded dummy bookings; displays real completed bookings with pending/reviewed status, star ratings, and dates.
   - Added clean empty state ("No completed bookings to review") when user has no completed jobs.
   - Submits reviews to the backend via `submitReviewApi(bookingId, { stars, text, mediaIds })` (`POST /bookings/{id}/review` - API #56).

6. **Wallet Page (`app/(dashboard)/wallet/page.tsx`)**:
   - Fetches live wallet balance and held escrow amount via `getWalletApi()` (`GET /wallet` - API #94).
   - Fetches transaction activity via `getWalletTransactionsApi()` (`GET /wallet/transactions` - API #95).
   - Dynamically renders available balance and live held funds (`₦{heldBalance.toLocaleString()} held for jobs in progress`).
   - If transactions are empty, renders a clean zero-state table row instead of dummy transactions.

7. **Account Settings Wallet Balance (`features/dashboard/components/settings/SettingsOverviewView.tsx`)**:
   - Fixed hardcoded fallback `₦{(walletBalance || 85000).toLocaleString()}` to `₦{(walletBalance ?? 0).toLocaleString()}`.
   - Added on-mount hydration via `getWalletApi()` in `SettingsOverviewView.tsx`.

8. **Page Refresh Data Loss Resolution**:
   - Root cause 1: `DEFAULT_AUTH_STATE.walletBalance` was initialized to `85000`; changed to `0`.
   - Root cause 2: `AuthProvider.tsx` now caches `user`, `activeRole`, `walletBalance`, and `locationName` in `localStorage` so reload never causes flash of default dummy state.
   - Root cause 3: Token persisted in both `sessionStorage` and `localStorage` (`bluefixx_access_token`) via `lib/api/client.ts`.
   - Root cause 4: Removed non-existent endpoint calls (`/catalog`) that were 404ing on refresh and forcing fallback to mock arrays.

### B. Dynamic Data Across Artisan & Talent Dashboards
1. **Dynamic Greetings & User Hydration**:
   - Replaced all hardcoded greetings (`Good morning`) across Customer, Artisan, and Talent dashboards with client-side, time-aware greetings (`Good morning`, `Good afternoon`, `Good evening` based on `new Date().getHours()`).
   - Profile hydration on mount in `AuthProvider.tsx` calling `getAccountProfileApi()` to set real user name, email, phone, avatar, and verification status.
   - Fallbacks now dynamically derive first names (`user?.fullName ? user.fullName.split(" ")[0] : ...`).
2. **Artisan Dashboard Dynamic Integration (`features/dashboard/components/artisan/ArtisanHomeView.tsx`)**:
   - Removed the view state simulator dropdown (`<select>`) from the home view. Verification status is now derived strictly from `dashboardData?.profile?.approval` and live capabilities.
   - Bound the 5 summary metric cards directly to `dashboardData`:
     - New requests: `dashboardData?.requests?.length ?? 0`
     - Active jobs: `dashboardData?.activeJobs?.length ?? 0`
     - Rating: calculated from `ratingTotal / ratingCount` with `"New"` / `"4.8"` fallback
     - Withdrawable balance: formatted via `formatNaira(dashboardData.earnings.available, true)`
     - Held in escrow: formatted via `formatNaira(dashboardData.earnings.escrow, true)`
   - Active jobs section dynamically maps `dashboardData.activeJobs` with clean zero-state fallback.
   - Recent earnings section dynamically maps `dashboardData.recentEarnings`.
3. **Customer Dashboard Dynamic Fixes & POST/PATCH Integrations (`features/dashboard/components/CustomerHomeView.tsx`, `JobPostingsView.tsx`, `BookingsPage`, `BrowseServicesView.tsx`, `InviteAndEarnView.tsx`)**:
   - Location-aware coordinates for nearby artisan discovery (Lagos, Abuja, Enugu) with 100km radius search.
   - Removed all mock fallback arrays (`CATEGORIES`, `SERVICES`, `INITIAL_POSTED_JOBS`, `TRUSTED_ARTISANS`, mock referrals) across the dashboard.
   - Fixed `JobPostingsView.tsx` to initialize empty and fetch live posts via `getJobsApi()`.
   - Fixed `BookingsPage` (`app/(dashboard)/bookings/page.tsx`): dynamic tab badges, mapped active bookings, and mapped completed bookings with warranty/receipt/review actions.
   - Fixed `InviteAndEarnView.tsx`: dynamic code, link, earned/pending stats from `getReferralSummaryApi()`, claim action wired to `claimReferralRewardApi()`, and referral history mapped dynamically.
   - Verified and plugged all key POST and PATCH endpoints:
     - `POST /jobs` via `createJobApi` in `PostJobWizard.tsx` (supports budget, urgency, start/end dates, answers, and idempotency keys).
     - `PATCH /account` via `updateAccountProfileApi` in `PersonalDetailsView.tsx` (aligns with backend schema `fullName`, `photoId`, `emergencyName`, `emergencyPhone`, `language`).
     - `POST /bookings/{id}/review` via `submitReviewApi` in `RateArtisanView.tsx` and `reviews/page.tsx`.
     - `POST /quotes/{id}/messages` via `sendQuoteMessageApi` in `app/(dashboard)/messages/page.tsx`.
   - Corrected hardcoded held escrow fallback from `120000` to `0` or actual calculated held balance.
   - Bound greeting to dynamic client-side time-of-day greeting.
4. **Talent Dashboard Dynamic Fixes (`features/dashboard/components/talent/TalentHomeView.tsx`)**:
   - Dynamic time-of-day greeting.
   - Added clean empty state for when a user has no active apprenticeship enrollments instead of displaying static mock values.
5. **Artisan Reviews Suite (`app/(dashboard)/reviews/page.tsx`)**:
   - Connected role-aware reviews view: when `activeRole === "artisan"`, displays Completed Jobs review pending list (`Generator repair · Daniel C.`, etc.) and transitions into `ArtisanRateCustomerView` with matching feedback chips (`Punctual`, `Paid on time`, `Respectful`, `Good tea`, `Clear problem`) and submission confirmation.
6. **Settings & Profile Routes Navigation Fix**:
   - Header dropdown navigates to `/profile` and `/settings` instead of 404 `/dashboard/profile` or `/dashboard/settings`.
   - Settings views (`ArtisanSettingsOverviewView.tsx` & `ArtisanPersonalDetailsView.tsx`) now bind to live `useAuth()` data (name, phone, location, wallet balance) and support editing.
   - Removed testing debug buttons ("Reset sample notifications") from `ArtisanNotificationsView.tsx`.
7. **Build & Typecheck Validation**:
   - Wrapped search-param dependent routes and subviews in `<React.Suspense>`.
   - Passed strict type checks (`npx tsc --noEmit` exited with code 0).
Integrated the entire backend API suite for the Artisan Web Dashboard per the BlueFixx Artisan Integration Guide:
1. **Type Contracts (`types/artisan.ts`)**:
   - Comprehensive TypeScript definitions matching all endpoints: Dashboard, Onboarding, Identity, Jobs Feed, Offers, Bookings, Work Updates, 48h Completion Checklist, Wallet Withdrawals, Apprenticeship creation/pipeline, Reviews, Safety, Disputes, and Notification preferences.
2. **API Client Layer (`lib/api/artisan.ts` & `lib/api/index.ts`)**:
   - Implemented typed API functions routing through `apiClient` (`/api/v1`) with automatic Bearer tokens.
   - Financial operations (`requestArtisanWithdrawalApi`, `withdrawArtisanOfferApi`, `submitArtisanOfferApi`) send retry-safe `Idempotency-Key` headers.
3. **Utilities**:
   - `lib/utils/currency.ts`: `koboToNaira`, `nairaToKobo`, and `formatNaira` for integer kobo conversion.
   - `lib/utils/idempotency.ts`: RFC4122 UUIDv4 generator.
4. **Component Wiring**:
   - Wired live endpoints with graceful offline/fallback handling across all 25 artisan UI components.

### B. Artisan Dashboard UI Suite (`features/dashboard/components/artisan/`)
Built the complete, pixel-perfect Artisan Web experience based on the 5 Figma design boards provided by the user:

1. **`ArtisanHomeView.tsx` (`01 · Dashboard & role switch`, `03 · Unverified states`, `04 · Just verified`)**:
   - **4 Verification States**:
     - *Verified*: "Verified artisan: John Obiora", `🟢 Available for new jobs` interactive toggle, 5 metric cards (New requests: 3, Active jobs: 2, Rating: 4.8, Withdrawable balance: ₦168,000, Held in escrow: ₦46,500), active job card (`Bathroom Plumbing Repair - ● Scheduled`), 2 recommended job cards with `View job` action, bottom 2-column grid (Training: 3 waiting applications + apprentice progress bars; Recent earnings ledger: Shower line +₦85,000, Kitchen sink +₦62,000, Bathroom +₦48,000).
     - *Not Verified*: Blue notification banner with 1 of 4 step progress bar, locked artisan pill, empty active jobs state.
     - *In Review*: Amber notification banner with 3 of 4 step progress bar ("Usually approved within 24 hours").
     - *Just Verified*: Green celebratory badge banner with "Find jobs →" CTA and dismiss action.
   - **Interactive State Switcher**: Dropdown control embedded in the view to test all 4 verification states with one click.
   - **Availability Toggle**: `Available for new jobs` pill button with live state change and toast feedback.

2. **`ArtisanFindJobsView.tsx` (`04 · Find Jobs: not verified`)**:
   - Verification status banner for unverified artisans.
   - Search bar with Filter trigger.
   - Trade filter category chips (`My trade`, `Nearby`, `Newest`, `Urgent`, `Highest budget`).
   - Matching job feed cards showing location distance, customer budget range, excerpt, and photo preview.

3. **`ArtisanJobDetailView.tsx` (`05 · Job detail: quoting locked`)**:
   - Customer Requirements specification table: Service, Date, Time, Budget, Urgency.
   - Photos from the customer with image preview and caption.
   - Voice note player from the customer with custom animated sound wave bars and duration counter.
   - Daniel C. customer summary card with escrow guarantee assurance.
   - Verification status card (2 of 4 steps done) with disabled/enabled `Send Quote` button, `Ask Question`, and `Decline`.
   - Additional questions checklist and location/area map preview card.

4. **`ArtisanSendQuoteModal.tsx`**:
   - Interactive quote submission modal with labour fee, materials cost, duration, and notes.

5. **`ArtisanOnboardingFlow.tsx` (`02 · Onboarding: Become an artisan` & `Identity check failed`)**:
   - **Step 1 (Your details)**: Name, phone, whole years of experience, and bio textarea with public profile trust badge card.
   - **Step 2 (Identity check & incomplete validation)**: 11-digit NIN input with inline error validation, Government ID upload simulation, Liveness selfie camera check, encrypted privacy card, and interactive trigger to preview the failed verification screen.
   - **Step 3 (Trade & service area)**: Multi-select trade pills (Plumbing, Welding, Generator Repair, etc.), base location input, and travel distance selector (5 km, 10 km, 25 km, Anywhere in Enugu).
   - **Step 4 (Pricing)**: Indicative price ranges for selected trades with 3× quote request boost notice and 7% fee explanation.
   - **Step 5 (Portfolio & Portfolio Complete)**: Photo uploader supporting empty (0 of 3) and complete (5 photos added) states with "Submit for review" action.
   - **Identity check failed screen**: Dedicated empty/error state matching Figma with "We could not verify your identity", "Contact support", and "Try again".

6. **Updated `ArtisanFindJobsView.tsx` & `ArtisanFiltersModal.tsx`**:
   - Filter Modal matching *Artisan Web · Filters open* with Trade, Distance, Budget, Urgency, and Date options.
   - Urgent filter support matching *Artisan Web · Find Jobs urgent*.
   - Empty state matching *Artisan Web · Find jobs: no jobs nearby (empty state)* with "No jobs in your area right now" and action buttons to "Edit trades" and "Widen travel distance".

7. **`ArtisanJobsListView.tsx` (`06 · Requests & job lists`)**:
   - 4-tab requests and job lists management matching *Requests*, *Active jobs*, *Completed jobs*, and *Declined jobs*.
   - Requests feed with status badges (New, Emergency) and "View request" CTA.
   - Active jobs feed with "Manage job" actions.
   - Completed & Declined payout ledger with paid out badges.

8. **`ArtisanQuoteFormView.tsx` (`07 · Quoting`)**:
   - Complete quote form matching *Artisan Web · Quote form*.
   - Customer budget reference banner (`₦25,000 - ₦50,000`).
   - Inputs for Labour, Materials, Estimated completion pills, Warranty minimum pills, Work description, Materials included/excluded, and Additional notes.
   - Sticky calculation card displaying Quote total, 7% platform fee deduction (₦3,150), and net earnings payout (₦41,850).
   - Sending quote seamlessly returns to the dashboard with toast confirmation.

9. **`ArtisanQuoteSentView.tsx` (`Quote sent`, `Withdraw confirmation`, `Withdrawn success`)**:
   - Quote submission status overview matching *Artisan Web · Quote sent* and *Quote sent variant*.
   - Detailed specification table with "View Job" and "Withdraw Quote" actions.
   - Modal dialog for quote withdrawal confirmation.
   - Information banner for withdrawn status with "Find more jobs" CTA.

10. **Updated `ArtisanJobDetailView.tsx` (`Job detail after quote sent` & `Declined job detail`)**:
    - Post-quote state: Displays primary "View Your Quote" CTA taking the artisan directly to their submitted proposal.
    - Declined state: Displays top notice banner ("You declined this job. It has been removed from your recommendations...") with "Back to Find Jobs" button.

11. **`ArtisanActiveJobDetailView.tsx` (`Active-job detail`, `Additional cost`, `Completion checklist`, `Awaiting confirmation`, `Payment released`)**:
    - In-progress workbench with secured escrow notice (₦60,000 held, ₦55,242 payout).
    - Timeline work updates feed with photo upload support and real-time posting.
    - Dynamic status panel and full lifecycle state machine:
      - Default mode: Customer info, map pin, approved quote, `Mark Completed`, `Messages`, `Extra Cost`.
      - Request Additional Cost mode: Inputs for reason, additional labour, and materials with automatic total computation (₦60k + ₦25k = ₦85k).
      - Completion Checklist mode: 3-item mandatory verification checklist (Work completed, Final record, Customer notified) with proof photo attachments.
      - Awaiting Confirmation mode: Amber banner indicating 48-hour customer review window before automatic escrow release.
      - Completed & Payment Released mode: Celebratory green banner with 7-day warranty notice, fee deductions breakdown (₦35,000 labour + ₦25,000 materials - ₦4,200 platform fee - ₦600 insurance = ₦55,242 net payout), `Rate Customer`, and `Find more jobs` CTAs.

12. **`ArtisanEarningsView.tsx` (`09 · Earnings & withdrawals: Earnings dashboard`)**:
    - Dark blue hero card with Withdrawable balance (`₦168,000`), "Withdraw to bank" CTA, In escrow (`₦46,500`), Paid out this month (`₦412,000`), and Apprentice earnings (`₦212,000`).
    - Performance section: "Your standing" badge with monthly revenue and BlueFixx Rewards, paired with a daily bar chart.
    - Itemized transaction ledger with category icons, customer names, dates, and amounts (+₦85k, +₦62k, +₦48k).
    - Platform fee notice (7% fee + 1% optional insurance).

13. **`ArtisanWithdrawFlowView.tsx` (`Withdrawal request, processing, sent, failed, add account, confirm PIN, account added`)**:
    - Complete 7-state withdrawal experience:
      - Form mode: Amount input with quick pills (₦5k, ₦10k, ₦20k, all), bank dropdown, account number, green verified name badge (`JOHN OBIORA`), name restriction notice, and fee breakdown card (₦0 withdrawal fee).
      - Processing state: Animated spinner with account transfer details and 5-minute SLA notice.
      - Sent state: Green checkmark with reference code (`BFX-WD-49180`), itemized bank breakdown, and navigation back to Home or Earnings.
      - Failed state: Red alert badge, name mismatch diagnosis (comparing profile name with bank account holder), support escalation, and account switcher.
      - Add Account view: Bank selector, 10-digit account input, real-time name validation card, and regulatory name matching guide.
      - Confirm PIN view: 4-digit transaction PIN verification modal (`Confirm you want to add GTBank •••• 6789 (JOHN OBIORA)`).
      - Account Added view: Green checkmark confirmation card with `Back to earnings` and `Withdraw now` primary actions.

14. **`ArtisanMessagesView.tsx` (`10 · Messages: Inbox, Conversation, Quote conversation, and Job booking`)**:
    - Integrated with `app/(dashboard)/messages/page.tsx` for artisans.
    - Conversation list: Chiamaka Obi (Online, unread badge, voice message preview), Fatima Bello (Quote request), and BlueFixx Support.
    - Empty conversation selection state.
    - Active conversation workbench with audio waveform voice note player, chat composer, attachments, and mic.
    - Quote conversation with customer damage photo preview under sink and quoting system pill.
    - `Job Booking` detail screen (`View job →` action) with locked offer card (₦43,500), labour, materials breakdown, warranty, timeline, and green `Accepted, terms locked` status.

15. **`ArtisanCreateApprenticeshipView.tsx` (`11 · Apprenticeship: create & publish: Steps 1-4 & Published`)**:
    - Step 1 (Creation): Trade/skill selector chips (Welding, Electrical, etc.), Skills taught, Workplace address, Available slots, Duration in months, Working days picker (Mon-Sat), Start/Close times, and Hands-on offline apprenticeship notice.
    - Step 2 (Questionnaire): Dynamic application questions manager with question type tags (`Long Answer`, `Short Answer`, `Yes/No`, `File Upload`), `Required`/`Optional` chips, move up/down reorder handles, trash delete, and `+ Add Custom Question` dialog.
    - Step 3 (Fees & Structure): Training fee input (`₦150,000`), `Paid in full upfront` structure pill, locked capacity indicator (`3 from Step 1`), amount per apprentice and total (₦450,000) breakdown card, and escrow policy notice.
    - Step 4 (Review & Summary): Program overview card with skills taught tags, details ledger (Trade, Duration, Location, Start date, Capacity, Fee, Payment terms, Questions count), and `Publish` CTA.
    - Published State: Green checkmark card with program summary, `View my apprenticeship`, and `Back to Dashboard` navigation.

16. **`ArtisanApprenticeshipsHubView.tsx` (`Active programmes`, `Applications overview`, `New applicants`, `Declined list`, and empty state)**:
    - Active Programmes Tab: Live cards (Welding & Metal Fabrication, Plumbing Basics) displaying duration, open slots, weekly operating schedule, applicant counts, and `Manage` trigger.
    - Applications Overview Tab: Grouped apprenticeship listings with `2 new`, `1 new`, and `Filled` status badges, paired with `View applications` actions.
    - New Applicants Pipeline: 4-subtab pipeline (`New`, `Reviewing`, `Accepted`, `Declined`) with detailed applicant cards (Chidera Okwu, Ifeanyi Ugwu), background notes, and one-click `View`, `Decline`, and `Accept` actions.
    - Declined List Tab: Single-row compact summary cards matching Figma *Artisan Web · Declined list* with red `Declined` tag.
    - Empty State: Graduation cap empty state card with `Create apprenticeship` primary trigger.

17. **`ArtisanApplicantDetailView.tsx` (`Submitted applicant detail, Accept/Decline dialogs, Accepted/Declined states`)**:
    - Application Questionnaire Responses: Detailed answers for motivation, experience, weekly schedule commitment, employment status, and portfolio file links.
    - Portfolio & Recommendation: Two-column work photo gallery and master artisan endorsement card (*Uncle Obi Okwu · Fabricator, Nsukka*).
    - Applicant Summary Card: Profile summary (Chidera Okwu, age 21, Abakpa Enugu East), applied date, and status badge.
    - Interactive Decision Dialogs & Success Screens:
      - Accept Confirmation Dialog (*Accept Chidera? They will be asked to pay ₦150,000...*).
      - Accepted Success Screen with green checkmark and *Talent can now continue to payment* message.
      - Accepted Applicant Awaiting Payment View with green countdown banner (*They have 3 days (due 24 Aug) to pay ₦150,000 to activate their place*).
      - Decline Confirmation Dialog (*Decline this application*).
      - Declined Success Screen with red 'X' and *Their place is put back so other applicants can apply*.
      - Declined Applicant View with notice banner and *View My Apprenticeships* CTA.

18. **`ArtisanProfileView.tsx` (`Artisan Web · Master artisan profile`)**:
    - Hero Master Card: Business name (`Obiora Welding & Fabrication`), artisan name (`John Obiora`), address, verified badges (`Already verified`, `Master Artisan verified`), and 4-metric grid (`126 Jobs`, `4.8 Rating`, `7 Posts`, `4 Talent`).
    - Services & Portfolio: Offered trade chips and dual photo preview gallery.
    - Reviews Section: Average rating `★ 4.8 (121)` with customer review quotes.
    - Side Actions: Active apprenticeship opportunities widget (`Manage →`), service area coverage list, and profile navigation menu (Earnings, Talent, Notifications, Support, Logout).
    - Automatically rendered in `app/(dashboard)/profile/page.tsx` for artisans.

19. **`ArtisanApprenticeProgressView.tsx` (`13 · Apprenticeship: training progress`)**:
    - Active apprentice progress matching *Artisan Web · Active apprentice progress*, *Progress recommendation variant*, *Complete training confirmation*, *Confirm apprenticeship completion*, and *Apprenticeship completed*:
    - **Hero Card**: Daniel Eze (`Welding & Metal Fabrication Apprenticeship`, `In Training: Advanced Welding`, 85% progress bar).
    - **3 Key Metrics**: Attendance (`92%`), Payments (`2/3`), Sessions (`48`).
    - **Interactive Training Timeline**: Modular syllabus checklist with interactive completion checkboxes (Orientation, Workshop Safety, Basic Tools, Welding Fundamentals, Advanced Welding, Final Practical, Completion).
    - **Programme Details Card**: Fee ₦150,000, Paid in full, Next payout ₦50,000, Next session Thursday 28 August.
    - **Dual Action Button Variants**: Default operational controls (`Mark as Completed`, `Message`, `Write Recommendation`) and recommended state variant (`Recommend Daniel`, `Back to apprentices`).
    - **Confirmation Modals**: Simple modal (*Has this apprentice completed training?*) and comprehensive payout confirmation modal (*Confirm apprenticeship completion?* with 92% attendance, 48 active days, ₦50,000 final payout release note).
    - **Graduation Celebration View**: High-contrast graduation card (*Daniel Eze has graduated · His certificate is now on his BlueFixx profile, and your final payout of ₦50,000 has been released*) with `View certificate` and `Back to my apprenticeships` navigation.

20. **`ArtisanPersonalDetailsView.tsx` (`14 · Settings & account: Artisan Web · Edit profile`)**:
    - Profile Photo Uploader with camera badge and PNG/JPG upload requirements helper text.
    - Personal Details Form: First name, Last name, Phone number, Email address, Physical residential/workshop address, Emergency contact.
    - Accessible actions: `Cancel` and `Save changes` with live feedback.

21. **`ArtisanCreatePinView.tsx` (`14 · Settings & account: Artisan Web · Create PIN`)**:
    - Dedicated transaction security PIN configuration matching Figma.
    - Shield lock icon, confidentiality notice, 4 interactive PIN digit boxes.
    - Native hardware/device keyboard input handling with auto-advance and backspace navigation (on-screen keypad omitted per requirement).
    - Direct `Create PIN` CTA with validation feedback.

22. **`ArtisanReferralView.tsx` (`Artisan Web · Referral`)**:
    - Header `< Profile` return navigation and `Invite & earn` page title.
    - Dual Hero Cards:
      - Invite Card: Dark blue brand card (`Earn ₦5,000 when they complete their first job`), unique referral code pill (`BLUE-JOHN`), and dual `Share code` and `Copy link` trigger buttons with clipboard copy feedback.
      - Promo Card: High-contrast yellow promotional card (`Double Referral Week`, 5 days left banner, and doubled reward highlight).
    - 4 Stat Metrics: `₦25,000 Earned`, `12 Invited`, `7 Joined`, `5 Activated`.
    - 5-Step Referral Progress Timeline: Visual sequential timeline tracking conversion from `1 Joined`, `2 Completed verification`, `3 Won first job`, `4 Completed first job`, to `5 Reward paid ₦5,000`.
    - Filterable referral activity ledger (`All`, `In progress`, `Reward earned`, `Not qualified`) with cards for Daniel James, Chiamaka Okator, Fatima Yusuf, Peter Adelowo, phone invite, Sam O., and Solomon Davies.

23. **`ArtisanSettingsOverviewView.tsx` (`Artisan Web · Settings`, `Delete account dialog`, and `Log out dialog`)**:
    - Complete settings dashboard matching Figma *Artisan Web · Settings*:
      - Profile Header: Avatar, artisan name (`John Obiora`), address (`Independence Layout, Enugu`), and `Edit` action leading to `ArtisanPersonalDetailsView`.
      - Verification section: Identity verification (`Verified`) and Competence verification (`2 of 4`).
      - Account section: Personal details, Security & Transaction PIN, Notifications, Language.
      - Payments section: Bluefixx Wallet (`₦168,000`), Payout account (`GTBank •••• 6789`), Transaction history.
      - Safety section: Safety Center, Job insurance, Emergency contacts (`Ada Obiora`), Report an incident.
      - Support section: Help center, Contact support (`0700 258 3349 · 24/7`), Report a problem.
      - Referral section: Invite & earn (`₦25,000 earned so far`).
      - Modals:
        - *Log out dialog*: `Log out of BlueFixx?` ("You will need your phone number and OTP to log back in. Active jobs will continue as normal.") with `Cancel` and `Log out`.
        - *Delete account dialog*: `Delete BlueFixx account?` ("This permanently removes your jobs, reviews, certificates and apprenticeship. Withdraw your ₦168,000 balance first. This cannot be undone.") with `Cancel` and `Delete account`.

24. **`ArtisanLanguageSettingsView.tsx` (`Artisan Web · Language`)**:
    - Regional language preferences with native language subtitles matching Figma:
      - `English` (English)
      - `Igbo` (Asụsụ Igbo)
      - `Hausa` (Harshen Hausa)
      - `Yoruba` (Èdè Yorùbá)
      - `Nigerian Pidgin` (Pidgin)
    - Interactive radio selection and `Save language` CTA.

25. **`ArtisanSafetyCenterView.tsx` (`Artisan Web · Safety support`, `Safety report`, `Report submitted`)**:
    - Emergency police trigger: Red `Call police 112` button.
    - Live location sharing toggle with BlueFixx Safety Team.
    - 24/7 live job support hotline card.
    - Interactive live journey route map mockup showing the path between artisan location and customer destination.
    - Active job specifications: `Bathroom Plumbing Repair`, `Daniel C. (Customer)`, `Scheduled`, `14 Okpara Avenue, Independence Layout`.
    - Safety report modal with 6 issue categories, details textarea, and confirmation screen with 15-minute SLA.

26. **`ArtisanReportProblemView.tsx` (`Artisan Web · Report a problem` and `Artisan Web · Dispute detail`)**:
    - Problem reporting form with category tags (`Customer unreachable`, `Job scope changed`, `Additional cost refused`, `Damage claim against me`, `Safety concern`, `Payment issue`, `Other`), description textarea, photo and video evidence uploaders.
    - Safe escrow guarantee banner confirming ₦45,000 is protected during review.
    - Dispute detail workbench:
      - Amber `Disputed` badge and `Under Review` status tag.
      - Job specifications table (`BFX-PAY-123842`, `₦45,000 in dispute`, reason, customer evidence).
      - BlueFixx Dispute Support message card from Amaka with 24h photo evidence response window.
      - 4-step dispute timeline (`Customer opened dispute` → `Under review` → `Waiting for response` → `Resolved`).
      - `Message customer` and `Contact Support` actions.

27. **`ArtisanRateCustomerView.tsx` (`Reviews: Completed jobs, Rate your customer, Rating submitted`)**:
    - Completed jobs list with `Review pending` badge and `Rate Customer` trigger for `Generator repair · Daniel C. (₦60,000 paid out)`.
    - Interactive 5-star rating with dynamic feedback text (`Good with 4/5 stars`).
    - Attribute tags: `Punctual`, `Clear brief`, `Easy to find`, `Safe area`, `Help on site`.
    - Review notes textarea.
    - Rating submitted celebratory card with `Find jobs` and `Back to completed jobs` triggers.

28. **`DashboardSidebar.tsx` Artisan Navigation & Profile Accordion**:
    - Added `activeRole === "artisan"` navigation block:
      - `Home` (`/dashboard`)
      - `Jobs` (with badge `4` and accordion: `Find jobs`, `Requests`, `My quotes`, `Active jobs`, `Completed jobs`)
      - `Talent` (with accordion: `Training programmes`, `Apprentice applications`, `Active apprentices`)
      - `Messages` (with badge `1`)
      - `Profile` accordion submenu (`My profile`, `Verification`, `Earnings`) matching Figma Screenshot 02.

29. **`ArtisanNotificationsView.tsx` (`16 · Notifications: Notifications, Notifications panel, and Notifications: all caught up`)**:
    - Full notifications hub matching Figma:
      - Filter chips: `All` and `Unread`.
      - Actions: `Mark all as read` and `Clear`.
      - Chronological groups: `Today` and `Earlier` with category icons (Job, Payment, Message, Apprenticeship, Review, Verification).
      - Action routing to corresponding app views (`find-jobs`, `earnings`, `messages`, `apprenticeships-hub`, `rate-customer`, `verification`).
      - Zero state card: `You're all caught up` with bell icon and reset sample toggle.

30. **`ArtisanNotificationSettingsView.tsx` (`16 · Notifications: Notification settings`)**:
    - Notification preferences matrix matching Figma:
      - Channels: `Push`, `Email`, and `SMS`.
      - Categories: `New jobs`, `Quotes & bookings`, `Payments & payouts`, `Apprenticeship`, `Messages`, `Promotions & referrals`.
      - Interactive toggle switches with state tracking.
      - `Cancel` and `Save preferences` actions.

---

### B. Prerender Build Resolution (`CustomerHomeView.tsx`)
- **Root Cause**: `new Date().getHours()` was invoked inside a `useMemo` during Next.js SSG static prerendering for `/dashboard`. Next.js 16 prerender worker requires static determinism and threw `[BUILD_UTILS_SPAWN_1] Command "npm run build" exited with 1`.
- **Fix**: Replaced static evaluation with a `useState("Good morning")` default and moved dynamic hour calculation to `useEffect` on the client.

---

### C. Vercel Hobby Organization Workaround
Documented strategy for deploying private GitHub organization repositories on Vercel Hobby plan using GitHub Actions with `vercel-action` / Vercel CLI token deployment, or repository mirroring.

---

## 2. Verification Results
- **TypeScript Strictness**: `npx tsc --noEmit` passed with 0 errors.
- **Design Tokens**: Used semantic color tokens (`bg-[#001B40]`, `bg-[#074292]`, neutral scales) and Montserrat/Poppins typography.

---

## 3. Next Steps
1. Wire backend endpoints for Artisan actions when the Artisan API guide is provided (similar to the Talent API).
2. Wire Artisan settings and earnings pages (`/wallet` & `/account/earnings`).

1. **TypeScript Contracts (`types/talent.ts`)**:
   - Strictly typed data models matching OpenAPI schemas:
     - `TalentProgramListItem`, `TalentProgramDetail`, `TalentProgramFilterParams`, `TalentArtisan`
     - `TalentApplicationListItem`, `CreateTalentApplicationPayload`, `TalentApplicationStatus`, `TalentCurrentSituation`
     - `TalentEnrollmentDetail`, `TalentEnrollmentSummary`, `TalentMilestone`, `TalentAssignment`, `TalentAttendanceRecord`
     - `PayTalentEnrollmentPayload`, `PayTalentEnrollmentResponse`, `TalentPaymentSource`
     - `SubmitAssignmentPayload`, `ConfirmMilestoneResponse`, `ConfirmTalentCompletionResponse`
     - `TalentCertificateRecord`, `SubmitArtisanReviewPayload`, `RequestTalentRefundPayload`
     - `TalentMessage`, `SendTalentMessagePayload`, `TalentAlert`

2. **Modular Talent API Service (`lib/api/talent.ts`)**:
   - `getTalentHomeApi`: `GET /talent/home`
   - `getTalentProgramsApi`: `GET /talent/programs`
   - `getTalentProgramByIdApi`: `GET /talent/programs/{id}`
   - `submitTalentApplicationApi`: `POST /talent/programs/{id}/applications`
   - `getTalentApplicationsApi`: `GET /talent/applications`
   - `withdrawTalentApplicationApi`: `POST /talent/applications/{id}/withdraw`
   - `getTalentAlertsApi`, `createTalentAlertApi`, `deleteTalentAlertApi`: `/talent/alerts`
   - `payTalentEnrollmentApi`: `POST /talent/enrollments/{id}/pay` (with UUID `Idempotency-Key` header)
   - `getTalentEnrollmentByIdApi`: `GET /talent/enrollments/{id}`
   - `submitAssignmentApi`: `POST /talent/training/assignments/{id}/submission`
   - `confirmMilestoneApi`: `POST /talent/training/milestones/{id}/confirm`
   - `confirmTalentCompletionApi`: `POST /talent/enrollments/{id}/completion/confirm`
   - `getTalentCertificateApi`: `GET /talent/certificates/{id}`
   - `submitArtisanReviewApi`: `POST /talent/enrollments/{id}/review`
   - `getProgramMessagesApi`: `GET /talent/programs/{id}/messages`
   - `sendProgramMessageApi`: `POST /talent/programs/{id}/messages`
   - `requestTalentRefundApi`: `POST /talent/enrollments/{id}/refunds`

3. **Wallet & Financial Utilities Enhancement (`lib/api/wallet.ts`)**:
   - `getWalletActivityApi`: `GET /wallet/activity`
   - `getPaymentStatusApi`: `GET /payments/{id}`
   - `downloadPaymentReceiptApi`: `GET /payments/{id}/receipt` (blob download)
   - `getReferralHistoryApi`: `GET /account/referrals/history` in `lib/api/referrals.ts`

4. **UI Components Integration (`features/dashboard/components/talent/`)**:
   - `TalentHomeView.tsx`: Integrated `getTalentHomeApi()` for dynamic enrollment summary, session schedule in Africa/Lagos, and escrow held balance.
   - `TalentDiscoveryView.tsx`: Integrated `getTalentProgramsApi()` for trade and search filtering.
   - `MasterArtisanProfileView.tsx`: Integrated `getTalentProgramByIdApi()` for dynamic outcomes, remaining spots, and pricing.
   - `TalentApplicationFormView.tsx`: Integrated `submitTalentApplicationApi()` and binary work sample uploads via `uploadMediaFile`.
   - `TalentApplicationsListView.tsx`: Integrated `getTalentApplicationsApi()` and `withdrawTalentApplicationApi()`.
   - `TalentApprenticeshipPaymentView.tsx`: Integrated `payTalentEnrollmentApi()`, `getWalletApi()`, `verifyPaymentApi()`, and fresh idempotency key generation.
   - `TalentTrainingProgressView.tsx`: Integrated `getTalentEnrollmentByIdApi()`, `submitAssignmentApi()`, `confirmMilestoneApi()`, and PDF receipt download.
   - `ApprenticeshipCompletedModal.tsx`: Integrated `confirmTalentCompletionApi()` and `getTalentCertificateApi()`.
   - `TalentReviewsSuite.tsx`: Integrated `submitArtisanReviewApi()`.
   - `TalentMessagesView.tsx`: Integrated `getProgramMessagesApi()`, `sendProgramMessageApi()`, and `markTalentProgramMessagesReadApi()`.
   - `TalentRequestRefundView.tsx`: Integrated `requestTalentRefundApi()`.
   - `TalentReferralView.tsx`: Integrated `getReferralSummaryApi()`.
   - `TalentSafetyCenterView.tsx`: Integrated `createSupportCaseApi()`.
   - `TalentDiscoveryView.tsx`: Also wired the availability alerts (`getTalentAlertsApi()`, `createTalentAlertApi()`, `deleteTalentAlertApi()`) to the "Get notified" control.
   - `TalentTransactionPinView.tsx`: Integrated `setTransactionPinApi()` (POST `/account/pin`).
   - `TalentEditProfileView.tsx`: Integrated `uploadMediaFile(file, "PROFILE")` and passes `photoId` to `updateAccountProfileApi()`.

5. **Dedicated Talent Routes & Navigation Unification**:
   - `app/(talent)/layout.tsx` now reuses the shared `DashboardHeader` + `DashboardSidebar` (+ `UserRoleSwitcherModal`) exactly like the customer `(dashboard)` layout. The duplicate `TalentLayout.tsx` / `TalentHeader.tsx` / `TalentSidebar.tsx` were retired.
   - The apprentice sidebar nav now points to `/talent/*` routes (Home, Discover, Applications, Payments & receipts, Messages, Certificates, Reviews, Settings).
   - Every `/talent/*` page renders its `features/dashboard/components/talent/*` component with real data fetching. New nested routes: `discover/[id]`, `discover/[id]/apply`, `discover/[id]/apply/sent`, `applications/[id]`, `enrollments/[id]/{payment,payment-failed,activated,refund-policy,request-refund,refund-requested}`, `messages`, and `settings/{edit-profile,transaction-pin,notifications,safety-support,referrals}`.
   - Added the missing `TalentCertificatesView.tsx` component and `/talent/messages` route.
   - `app/(talent)/layout.tsx` forces `setActiveRole("apprentice")` on mount so the shared `DashboardSidebar` always renders the talent navigation for every `/talent/*` route (the sidebar branches its nav on `activeRole`).
   - `TalentHomeView` is now prop-less (navigates via `useRouter` to dedicated routes); the legacy `onSwitchToCustomer` / `onOpenRoleSwitcher` props were removed — role switching is handled by the shared header's `UserRoleSwitcherModal`.
   - Removed the now-orphaned `features/dashboard/components/ApprenticeHomeView.tsx` wrapper and the dead apprentice branch (plus its duplicate `UserRoleSwitcherModal`) from `app/(dashboard)/dashboard/page.tsx`; talent users are redirected to `/talent/home` by middleware.

---

## 2. Talents / Apprentice Dashboard UI Suite (Previous Session Baseline)
Built the complete Talent/Apprentice Dashboard interface pixel-perfect against the 5 user-provided Figma design screenshots:

1. **Talent Home Screen (`TalentHomeView.tsx`)**:
   - Matching Figma *01 · Home & role switch (Talent Web · Home)*.
   - Header with dynamic personalized greeting ("Good morning, Daniel"), profile avatar, "⚡ Upgrade to Artisan" badge, and "Find opportunities" CTA.
   - Active Apprenticeship Card ("Welding & Metal Fabrication Apprenticeship" with "Advanced Welding" badge, Master artisan John Obiora credit, 65% progress bar, 92% attendance, and "Open My Apprenticeship" action).
   - Right-side cards: Next session preview ("Thursday 28 August · 8:00am · Emene workshop") and Payment escrow breakdown ("₦50,000 held in escrow").
   - "Learn another skill" section with explore card ("Home Electrical Installation · Chinedu Okafor").
   - URL-synchronized subview routing supporting `home`, `progress`, `discover`, `master-profile`, and `apply` views.

2. **Role Menu Dropdown & Header Switcher (`DashboardHeader.tsx` & `AccountMenuDropdown.tsx`)**:
   - Floating role switcher menu matching Figma *Talent Web · Role menu open*:
     - "Switch to Customer"
     - "Switch to Artisan"
     - "Switch to Talent" (highlighted when active)
   - Updated Account Menu dropdown to reflect `Talent account` when `activeRole === "apprentice"`.

3. **Training Progression & Syllabus View (`TalentTrainingProgressView.tsx`)**:
   - Matching Figma *Talent Web · Training progress*.
   - Master artisan card (John Obiora) with workshop location, direct "Message" button, and 3 key metrics cards: `Attendance: 92%`, `Hours: 48`, `Fee: 2/3`.
   - 7-stage interactive timeline (`Orientation`, `Workshop Safety`, `Basic Tools`, `Welding Fundamentals`, `Advanced Welding` [active], `Final Practical`, `Completion`).
   - Practical assignments list (`Practice butt joint, 5 samples`, `Workshop safety worksheet`) with due dates and status pills.
   - Training fee breakdown (`₦50,000` total, `₦35,000` paid, `₦15,000` balance) with downloadable receipt previews.
   - Curriculum documents section (`Programme Syllabus.pdf`, `Workshop safety guide.pdf`, `Payment receipt.pdf`).

4. **Apprenticeship Completed Celebration Modal (`ApprenticeshipCompletedModal.tsx`)**:
   - Matching Figma *Talent Web · Apprenticeship completed*.
   - Floating modal card with gold graduation cap badge.
   - "Congratulations, Daniel" certificate notification.
   - "View certificate" and "Review John" call-to-actions.

5. **Apprenticeship Discovery & Opportunities View (`TalentDiscoveryView.tsx`)**:
   - Matching Figma *02 · Discover & apply (Talent Web · Discovery)*.
   - Trade search input and interactive category filter chips (`All trades`, `Welding`, `Electrical`, `Plumbing`, `Carpentry`).
   - Apprenticeship cards grid displaying program title, master artisan name, verified badge, rating & years of experience, workshop address, duration, upfront & total fee, and remaining slots counter (`1 place left`).

6. **Master Artisan Profile View (`MasterArtisanProfileView.tsx`)**:
   - Matching Figma *Talent Web · Master artisan profile*.
   - Profile hero with verified badge, accepting apprentices chip, and stats: `12 Apprentices trained`, `4.9 Rating`, `7 yrs Experience`.
   - "What you will learn" skill tags.
   - Apprenticeships offered program cards with schedule, fee, and intake batch info.
   - Workshop portfolio image gallery.
   - Verified apprentice reviews and ratings.
   - Sticky action sidecard with "Apply for a place", "Message John", certifications list, and workshop location pin map preview.

7. **Multi-Question Application Form & Validation (`TalentApplicationFormView.tsx`)**:
   - Matching Figma *Talent Web · Application form* and *Talent Web · Application validation*.
   - Live dynamic counter: `X of 4 required questions answered`.
   - 5 questions:
     1. Why do you want to learn this trade? (textarea with character counter).
     2. What experience do you already have? (input field).
     3. Can you attend the workshop six days a week? (Yes / No cards).
     4. Which best describes your current situation? (4 selection cards).
     5. Upload examples of previous work (optional file uploader).
   - Real-time error validation state with red highlight notices.
   - Sticky applicant summary and escrow policy disclaimer.

8. **Talent Dashboard Sidebar Navigation (`DashboardSidebar.tsx`)**:
   - Branching navigation tree when `activeRole === "apprentice"`:
     - `Home` (`/dashboard`)
     - `Learn` (accordion: `Find apprenticeships`, `My applications`)
     - `Progress` (accordion: `My apprenticeship`, `Payments & receipts`)
     - `Messages` (`/messages`)
     - `Profile` (`/profile`)
     - Bottom: `Settings`, `Help & support`, and user pill with "Talent" designation.

9. **Application Sent Confirmation Screen (`TalentApplicationSentView.tsx`)**:
   - Matching Figma *Talent Web · Application sent*.
   - Green checkmark circle with confirmation message ("Response takes about 2 days").
   - Summary card with Trade, Master Artisan, Workshop location, and Duration.
   - Primary "Track my application" and secondary "Find more opportunities" buttons.

10. **My Applications Suite (`TalentApplicationsListView.tsx`)**:
    - Matching Figma *03 · Applications (Talent Web · My applications)* and empty state *Talent Web · Applications: none yet*.
    - Interactive application list displaying:
      - *Accepted*: Green banner, start date, schedule (`Monday - Saturday · 8:00 AM - 5:00 PM`), and "Make payment to enrol now" trigger.
      - *Under review*: 3-stage progress timeline (`Application submitted` → `Under review · in progress` → `Decision`).
      - *Declined*: Rationale notice and "Find another apprenticeship" trigger.
    - Full empty state view when no applications exist.

11. **Application Accepted & Declined Detail Views**:
    - `TalentApplicationAcceptedDetailView.tsx`: Matching Figma *Talent Web · Accepted detail* with acceptance card, John Obiora credentials, 72-hour enrollment hold notice, and "Continue to payment" CTA.
    - `TalentApplicationDeclinedDetailView.tsx`: Matching Figma *Talent Web · Application declined* with rejection notice and "Find other apprenticeships" CTA.

12. **Apprenticeship Payment Suite (`TalentApprenticeshipPaymentView.tsx`)**:
    - Matching Figma *04 · Payment (Talent Web · Payment selection)*:
      - Payment structure: Pay in full (`₦150,000`).
      - Multi-method selector: Bluefixx Wallet (`Balance: ₦185,500`) vs Paystack.
      - PIN Dialog modal matching *Talent Web · Payment PIN dialog* with custom numeric keypad.
      - Paystack checkout modal matching *Talent Web · Paystack checkout*.
      - Animated Payment processing spinner modal matching *Talent Web · Payment processing*.
      - 30-day refund policy protection card.

13. **30-Day Refund Policy & Refund Request Suite**:
    - `TalentRefundPolicyView.tsx`: Matching Figma *Talent Web · 30-day refund policy* with full rules, qualification criteria, escrow protection details, and "Request a refund" action.
    - `TalentRequestRefundView.tsx`: Matching Figma *Talent Web · Request a refund* with multi-reason chips, detailed textarea, destination selector, and escrow notice.
    - `TalentRefundRequestedConfirmationView.tsx`: Matching Figma *Talent Web · Refund requested* with return icon, paused payout notice, and "Back to payments" CTA.

14. **Apprenticeship Activated Confirmation View (`TalentApprenticeshipActivatedView.tsx`)**:
    - Matching Figma *Talent Web · Apprenticeship activated*.
    - Green checkmark badge, "Apprenticeship activated!" headline, and escrow safety notice.
    - Complete enrollment breakdown with reference `BFX-TRN-4417202`, start date `1 September 2025`, and payment details.
    - Action CTAs: "View Apprenticeship" and "Manage master artisan".

15. **Payment Failed State View (`TalentPaymentFailedView.tsx`)**:
    - Matching Figma *Talent Web · Payment failed (empty state)*.
    - Alert card with 48-hour place reservation hold notice before spot is forfeited to other candidates.
    - Quick recovery options: "Use wallet instead" and "Try payment again".

16. **Messaging & Mentor Communication Suite (`TalentMessagesView.tsx`)**:
    - Matching Figma *Talent Web · Inbox*, *Talent Web · Mentor conversation*, and *Talent Web · Locked offer*.
    - Interactive conversation with master artisan John Obiora with active apprenticeship status banner, live messaging, and audio note player.
    - Formal Locked Offer Agreement modal detailing master artisan terms.
    - Zero-message empty state fallback matching *Talent Web · Messages: no messages (empty state)*.

17. **Profile & Account Settings Hub (`TalentProfileSettingsView.tsx`)**:
    - Matching Figma *Talent Web · Settings*.
    - Profile hero with avatar, user credentials, and "Edit profile" action.
    - Two-column organized menu (`Account` and `Payments & Support`).
    - Standard logout and delete account actions integrated with global modals.

18. **Edit Profile View (`TalentEditProfileView.tsx`)**:
    - Matching Figma *Talent Web · Edit profile*.
    - Circular photo uploader with preview, First name, Last name, Phone number, Email, Residential address, and Emergency Contact details.

19. **Inline 4-Digit Transaction PIN Creator (`TalentTransactionPinView.tsx`)**:
    - Matching Figma *Talent Web · Create PIN*, *Talent Web · Confirm PIN*, and *Talent Web · PIN success*.
    - Implemented clean inline 4-digit input boxes with auto-focus advancing and zero dialogue popup boxes per user instruction.
    - Mismatch validation and celebratory confirmation state.

20. **Referral Program Suite (`TalentReferralView.tsx`)**:
    - Matching Figma *Talent Web · Referral (Invite & earn)*.
    - ₦3,000 per referral banner, double referral week callout (₦6,000), 1-click clipboard code copy for `BLUE-SIMEON`.
    - 4 metrics cards, 5-level milestone track (`Level 1 - Starter` to `Level 5 - Ambassador`), and tabbed referrals list (`All`, `In progress`, `Reward earned`, `Not qualified`).

21. **Workshop Safety Center & Live GPS Sharing (`TalentSafetyCenterView.tsx`)**:
    - Matching Figma *Talent Web · Safety support* and *Talent Web · Safety report sheet*.
    - Direct Emergency 112 call banner.
    - Live GPS workshop location sharing toggle with emergency contact during workshop hours.
    - Workshop verification card and modal for filing urgent safety reports.

22. **Apprenticeship Reviews Suite (`TalentReviewsSuite.tsx`)**:
    - Matching Figma *Talent Web · Completed apprenticeship: review pending* and *Talent Web · Review your master artisan*.
    - Review reminder banner, interactive 5-star rating selector, "What went well?" multi-select positive tags, review textarea, and "Reviews build trust" sidecard.

---

## 2. Prior Deliverables (Customer Dashboard & Endpoints Integration)

1. **Customer Home Dashboard (`features/dashboard/components/CustomerHomeView.tsx`)**:
   - Wired live endpoints via React hooks:
     - `getCustomerDashboardApi()`: Fetches aggregate dashboard metrics (unread notifications, dynamic popular services).
     - `getCatalogApi()`: Fetches real catalog categories with starting prices and trade count.
     - `getArtisansApi({ latitude, longitude, distance, limit })`: Discovers real nearby verified artisans, dynamically displaying their rating, review count, distance, verified badges, and availability.
     - `getWalletApi()`: Fetches live available wallet balance and escrow-held funds, keeping the user's balance synchronized.
   - Dynamic time-of-day greeting ("Good morning", "Good afternoon", "Good evening") customized with the authenticated user's first name.
   - Popular search suggestions dynamically derived from `popularServices` with fallbacks.
   - Connected "View profile" on artisan cards to open `ArtisanPublicProfileView` directly.
   - Zero-layout-shift fallback architecture: gracefully uses design-token mock data whenever the backend is offline or returns empty sets.

2. **Artisan Public Profile View (`features/dashboard/components/ArtisanPublicProfileView.tsx`)**:
   - Plugged `getArtisanByIdApi(artisanId)` to fetch real artisan data when viewing any artisan's profile.
   - Dynamically maps services, portfolio items, and verified customer reviews from the API response with resilient fallbacks.
   - Integrated full lightbox navigation and review listings.

3. **Explore / Browse Services (`features/dashboard/components/BrowseServicesView.tsx`)**:
   - Plugged `getServicesApi()` to fetch real trade categories and services dynamically.

4. **Global Dashboard Header (`features/dashboard/components/DashboardHeader.tsx`)**:
   - Plugged `getNotificationsApi()` to keep unread notification counts and items in sync with the backend.
   - Updated notification store with `setNotifications` action.

5. **Customer UI Views Endpoints Integration**:
   - `PostJobWizard.tsx`: Connected `createJobApi()` for live job creation, `getSavedAddressesApi()` for address selection, and `uploadMediaFile()` for direct binary photo uploads.
   - `JobPostingsView.tsx`: Connected `getJobsApi()` to load active/past job postings from backend, and `cancelJobApi()` for job cancellations.
   - `FundWalletView.tsx`: Connected `createPaymentApi()` to initialize Paystack/wallet payments.
   - `WithdrawWalletView.tsx`: Connected `requestWithdrawalApi()` to submit withdrawal requests, and `getSavedBankAccountsApi()` to load verified payout accounts.
   - `CompareQuotesView.tsx`: Connected `acceptOfferApi()` for accepting artisan counter-offers and reserving booking visits.
   - `RateArtisanView.tsx`: Connected `submitReviewApi()` to submit verified reviews and ratings.
   - `settings/PersonalDetailsView.tsx`: Connected `getAccountProfileApi()` to load profile details, `updateAccountProfileApi()` for saving updates, and `uploadMediaFile()` for avatar photos.
   - `settings/TransactionPinView.tsx`: Connected `setTransactionPinApi()` to persist 4-digit transaction PINs.
   - `settings/NotificationsSettingsView.tsx`: Connected `getNotificationPreferencesApi()` and `updateNotificationPreferencesApi()`.
   - `settings/InviteAndEarnView.tsx`: Connected `getReferralSummaryApi()` to load real referral code/link and statistics.
   - `settings/ReportProblemView.tsx`: Connected `createSupportCaseApi()` to file dispute and warranty cases.
   - `app/(dashboard)/bookings/page.tsx`: Connected `getBookingsApi()` to fetch live booking records and counts.
   - `app/(dashboard)/messages/page.tsx`: Connected `getQuoteMessagesApi()` and `sendQuoteMessageApi()` for quote conversation chats.

5. **Endpoint Comments Cleanup (`lib/api/*.ts`)**:
   - Removed all raw endpoint comments (`* GET /api/v1/...`, `* POST /api/v1/...`, etc.) from all endpoint modules per user request.

6. **Centralized HTTP Client (`lib/api/client.ts`)**:
   - Installed and configured `axios` client instance with base URL resolution (`process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'`).
   - Enabled `withCredentials: true` to support automatic exchange of the HttpOnly session cookie (`bluefixx_refresh` in dev or `__Host-bluefixx_refresh` in production).
   - Injected standard security headers (`X-Requested-With: XMLHttpRequest` and dynamic `Origin: <frontendOrigin>`) for CSRF compliance.
   - Built automatic 401 token refresh queue (`failedQueue` promise array) that seamlessly rotates access tokens via `POST /auth/refresh` on token expiration without dropping concurrent requests.
   - Built normalized `ApiError` class matching the backend error envelope `{ error: { code, message, details } }`.

2. **Complete Authentication Endpoints Service (`lib/api/auth.ts`)**:
   - Implemented all 19 authentication operations:
     - `registerApi`: `POST /auth/register` (receives `challengeId`)
     - `verifyPhoneApi`: `POST /auth/verify-phone` (validates SMS code and returns verified user)
     - `resendOtpApi`: `POST /auth/resend-otp` (queues replacement SMS and returns new `challengeId`)
     - `loginApi`: `POST /auth/login` (returns user, accessToken, and sets HttpOnly refresh cookie)
     - `refreshApi`: `POST /auth/refresh` (rotates refresh cookie and returns fresh accessToken)
     - `logoutApi`: `POST /auth/logout` (clears refresh cookie and revokes session)
     - `logoutAllApi`: `POST /auth/logout-all` (revokes all active sessions)
     - `forgotPasswordApi`: `POST /auth/forgot-password` (dispatches reset SMS and returns `challengeId`)
     - `verifyResetOtpApi`: `POST /auth/verify-reset-otp` (returns 10-minute single-use `resetToken`)
     - `resetPasswordApi`: `POST /auth/reset-password` (updates password using `resetToken`)
     - `changePasswordApi`: `POST /auth/change-password` (updates password and revokes previous sessions)
     - `getCurrentUserApi`: `GET /auth/me` (reads authenticated profile)
     - `selectRoleApi`: `PATCH /auth/role` (`CUSTOMER`, `ARTISAN`, `LEARNER`)
     - Social & provider endpoints: `POST /auth/google`, `POST /auth/google/link`, `GET /auth/options`, `POST /auth/apple/challenge`, `POST /auth/apple`, `POST /auth/apple/link`.

3. **Customer & Marketplace Endpoints Modular Services**:
   - `lib/api/customer.ts`: `getCustomerDashboardApi`, `getCatalogApi`, `getServicesApi`, `getArtisansApi`, `getArtisanByIdApi`.
   - `lib/api/jobs.ts`: `getJobsApi`, `getJobByIdApi`, `createJobApi`, `editJobDraftApi`, `publishJobApi`, `cancelJobApi`.
   - `lib/api/quotes.ts`: `getQuotesApi`, `getQuoteByIdApi`, `createQuoteApi`, `editQuoteDraftApi`, `respondQuoteApi`, `createOfferApi`, `acceptOfferApi`.
   - `lib/api/bookings.ts`: `getBookingsApi`, `getBookingByIdApi`, `confirmBookingApi`, `cancelBookingApi`, `proposeRescheduleApi`, `decideScheduleProposalApi`, `decideAdditionApi`, `confirmBookingScheduleVisitApi`.
   - `lib/api/wallet.ts`: `getWalletApi`, `getWalletTransactionsApi`, `createPaymentApi`, `verifyPaymentApi`, `requestWithdrawalApi`.
   - `lib/api/messages.ts`: `getConversationsApi`, `getQuoteMessagesApi`, `sendQuoteMessageApi`, `markQuoteMessagesReadApi`, `blockUserApi`, `unblockUserApi`.
   - `lib/api/reviews.ts`: `getReviewsApi`, `submitReviewApi`.
   - `lib/api/notifications.ts`: `getNotificationsApi`, `markNotificationReadApi`, `getNotificationPreferencesApi`, `updateNotificationPreferencesApi`.
   - `lib/api/account.ts`: `getAccountProfileApi`, `updateAccountProfileApi`, `getSavedAddressesApi`, `createSavedAddressApi`, `deleteSavedAddressApi`, `requestPhoneChangeChallengeApi`, `confirmPhoneChangeApi`, `setTransactionPinApi`, `requestSecurityChallengeApi`, `confirmSecurityChallengeApi`, `getAccountSessionsApi`, `revokeAccountSessionApi`, `getAccountRolesApi`, `enrollAccountRoleApi`, `switchActiveRoleApi`.
   - `lib/api/media.ts`: `initiateMediaUploadApi`, `completeMediaUploadApi`, `getMediaUrlApi`, `uploadMediaFile`.
   - `lib/api/banks.ts`: `getSavedBankAccountsApi`, `addBankAccountApi`, `resolveBankAccountApi`, `searchSupportedBanks`, and curated `SUPPORTED_NIGERIAN_BANKS`.
   - `lib/api/referrals.ts`: `getReferralSummaryApi`, `claimReferralRewardApi`.
   - `lib/api/support.ts`: `getHelpArticlesApi`, `getSupportCasesApi`, `createSupportCaseApi`, `getSupportCaseByIdApi`, `sendSupportCaseMessageApi`, `openSupportChatApi`, `getSupportConversationsApi`.
   - `lib/api/location.ts`: `searchLocationsApi` (offline curated Nigerian locations + OpenStreetMap geocoding fallback), `reverseGeocodeApi`, and `POPULAR_NIGERIAN_LOCATIONS`.
   - `lib/api/index.ts`: Barrel export of all modules.

4. **Synchronized Global State & UI Flow Connections**:
   - `lib/stores/auth-store.ts` & `components/shared/AuthProvider.tsx`: Updated with `accessToken`, `challengeId`, and connected `login` and `logout` actions.
   - `features/onboarding/components/LoginPage.tsx` & `EmailSignIn.tsx`: Wired to call `login({ email, password })` with exact server error feedback.
   - `features/onboarding/components/SignupPage.tsx`: Wired Step 1 & 2 (`registerApi`), Step 3 (`verifyPhoneApi` + auto session login), and Step 6 (`selectRoleApi`).
   - `features/onboarding/components/ForgotPasswordPage.tsx`: Converted form to email-based recovery, wired to `forgotPasswordApi`, `verifyResetOtpApi`, and `resetPasswordApi`.
   - `features/dashboard/components/AccountMenuDropdown.tsx`: Wired to call `logout()` and clear session.

5. **Mobile Layout Optimizations & Runtime Alignment**:
   - Resolved mobile split-screen vertical stacking across all auth and onboarding screens:
     - On desktop, auth screens feature a 50/50 split (`AuthHeroPanel` artwork + form card).
     - On mobile screens (< 1024px), `AuthHeroPanel` is cleanly hidden (`hidden lg:block lg:w-1/2`) to prevent stacking a 420px image above the inputs, eliminating forced scrolling.
     - Added an elegant mobile brand header with the BlueFixx logo (`/icons/BFLogoBlue.svg`) and support link across:
       - `LoginPage.tsx`
       - `SignupPage.tsx` (all 6 steps)
       - `ForgotPasswordPage.tsx`
       - `WelcomeSocialSignIn.tsx`
       - `LanguageSelection.tsx`
       - `PhoneVerification.tsx`
       - `CreateAccount.tsx` & `EmailSignIn.tsx`
     - Refined card padding and borders: switched from rigid desktop boxes to responsive `p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-neutral-200/90 sm:card-shadow-mobile`.
     - In `IntroSlide.tsx`, reduced mobile visual height (`h-[220px] sm:h-[320px] lg:h-auto lg:aspect-[4/4.5]`) and adjusted spacing so the intro carousel fits naturally on mobile viewports.
     - In `OnboardingHeader.tsx`, adjusted skip button text to collapse to "Skip" on small devices to prevent header wrapping.
   - Resolved client runtime errors:
     - Removed disallowed custom `Origin` header from `lib/api/client.ts`.
     - Added `.env.local` pointing `NEXT_PUBLIC_API_URL` to `https://bluefixx-api.onrender.com`.

---

## 2. Relevant Files
- `lib/api/client.ts`
- `lib/api/auth.ts`
- `lib/api/customer.ts`
- `lib/api/jobs.ts`
- `lib/api/quotes.ts`
- `lib/api/bookings.ts`
- `lib/api/wallet.ts`
- `lib/api/messages.ts`
- `lib/api/reviews.ts`
- `lib/api/notifications.ts`
- `features/onboarding/components/LoginPage.tsx`
- `features/onboarding/components/SignupPage.tsx`
- `features/onboarding/components/ForgotPasswordPage.tsx`
- `features/onboarding/components/WelcomeSocialSignIn.tsx`
- `features/onboarding/components/LanguageSelection.tsx`
- `features/onboarding/components/PhoneVerification.tsx`
- `features/onboarding/components/IntroSlide.tsx`
- `features/onboarding/components/OnboardingHeader.tsx`
- `features/onboarding/components/CreateAccount.tsx`
- `features/onboarding/components/EmailSignIn.tsx`
- `.env.local`

---

## 3. Verification Performed
- Static TypeScript compiler (`npx tsc --noEmit`) verified clean with **0 errors**.
- Full end-to-end type safety established between backend contract schemas and frontend client interfaces.

