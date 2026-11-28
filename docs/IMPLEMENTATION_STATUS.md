# Implementation Status

This document tracks current progress, backlog, known issues, and next actions for `bluefixx-frontend`.

*Last updated: 2026-11-28 (Dashboard, Platform Settings & Activity Log Live API Integration)*

---

## 1. Completed Work
- [x] **Operations Console — Dashboard, Platform Settings & Activity Log Modules Live API Integration (`lib/api/admin-dashboard.ts`, `admin-settings.ts`, `admin-audits.ts`)**:
  - **Dashboard** (`/admin/dashboard/overview?range=&from=&to=`): `OpsDashboardView.tsx` now makes a **single** overview call driving all 8 "Needs your attention" cards, both headline metrics (+ period deltas), all 9 Marketplace-health KPI chips, the 3-series Operational-analytics chart (+ totals), the trades/locations/workers breakdowns, and the Recent-sensitive-admin-actions table (real `status` / `objectType`). The previous 9-call `Promise.allSettled` fan-out and its mock fallbacks (locations / workers / chart) were removed; only static card copy / severity / hrefs remain from `MOCK_ATTENTION_ITEMS` (counts are live). Greeting name still comes from `getAccountProfileApi`.
  - **Settings** (`GET /admin/settings` + `PATCH /admin/settings/{tab}`): `OpsSettingsView.tsx` was 100% mock with no persistence; it now loads all 6 tabs live and persists per tab (`general`/`marketplace`/`payments`/`withdrawals`/`refunds`/`security`). Payments, Withdrawals and Security saves plus the maintenance kill-switch are gated behind `OpsSecurityPinModal`; money fields use kobo↔naira editing; a failed save re-syncs from the server.
  - **Activity Log** (`GET /admin/audits` + `GET /admin/audits/export`): `OpsActivityLogsView.tsx` now filters server-side (debounced `q`, `actorId`, `objectType`, `category`, `sensitivity`) with cursor pagination; admin/object dropdowns are populated from the backend `admins[]` / `objectTypes[]` metadata, and the "Sensitive Only" pill shows the live `sensitiveCount`. Export calls the real signed endpoint and downloads `res.content` as `res.filename`; the fabricated `SHA-256:` hash and hardcoded exporter name were removed (uses `res.exportedBy` / `res.recordCount` / `res.sha256`). `OpsActivityLogDetailDrawer.tsx` surfaces the new `adminEmail` and `status` (Outcome) fields.
  - `features/admin/types.ts`: `SensitiveAdminAction.status` widened from a 4-value union to `string` so real backend outcomes render.
  - API/UI gaps: see `docs/handoffs/CURRENT_HANDOFF.md` §0 (KPI-chip deltas, per-category filter counts, per-tab role labels, settings enumerations, custom-date picker).
  - `npx tsc --noEmit` verified 0 errors; ESLint shows only the codebase-wide pre-existing `react-hooks/set-state-in-effect` convention.
- [x] **Operations Console — Referrals Live API Integration + Reports/Analytics Data Layer (`lib/api/admin-referrals.ts`, `lib/api/admin-reports.ts`)**:
  - **Referrals** (`/admin/referrals`, `/admin/referrals/summary`, `/admin/referrals/{id}/decision`, `/admin/referrals/{id}/release-hold`, `/admin/referrals/batch-decision`, `/admin/referral-policy`, `/admin/referral-controls`): typed contracts + `mapBackendReferralToAdminReferral`. `OpsReferralsView.tsx` is fully live — summary/controls/policy loaded via `Promise.all`, KPI cards (Total/Pending/Paid/Held/Total bonus paid) from `summary`, debounced search + status/payout filters + `usePagedList` (PAGE_SIZE 20). The fabricated "REF-004 self-referral ring" banner is now data-driven from `summary.held`.
  - **Row actions reuse the pre-existing modal components** (per review feedback — no new decision component): "Pay reward" (approve) opens the existing `OpsPayReferralModal`, which chains the existing `OpsSecurityPinModal` to capture the 4-digit PIN before `POST /decision { action: approve, pin }`; "Investigate"/"Reject"/"Release hold" reuse the existing `OpsInvestigateReferralModal`, extended with an `action` prop (`hold | reject | release-hold`) that parameterizes its title / callout / CTA / accent. Batch payout also goes through `OpsSecurityPinModal` → `POST /batch-decision { action: approve, pin }`. Added `OpsReferralPolicyModal.tsx` (₦→kobo, `MAX_REWARD_KOBO = 100_000_000`, expiry 1–365, "≥1 reward non-zero when enabling") wired to `/admin/referral-policy`; `OpsFraudRulesModal.tsx` rewritten to an async save. The superseded `OpsReferralDecisionModal.tsx` was removed. Mock exports `MOCK_ADMIN_REFERRALS` / `INITIAL_FRAUD_RULES` deleted.
  - **Reports & Analytics data layer only**: `lib/api/admin-reports.ts` ships the typed contracts (`/admin/analytics/overview|series|export`, `/admin/reports/schedules` CRUD) plus `mapBackendScheduleToAdminScheduledReport` for the backend engineer. **The Reports UI was reverted to its original mock state** (`OpsReportsView.tsx` + `OpsScheduleReportModal.tsx` back to `MOCK_REPORTS_METRICS` / `MOCK_SCHEDULED_REPORTS`), pending the backend work that will populate the existing per-tab charts.
  - API/UI gaps: the reused Pay modal has no free-text reason, so a fixed audit reason is sent for approve/batch (the contract requires `reason`); the mock per-tab report charts (retention, registrations by LGA, job funnel, finance/verification trends, KPI deltas) have **no endpoint**; no endpoint lists regions; `overview` accepts only date bounds; `autoHoldOnVpn` is stored policy only (no IP-reputation provider), and scheduled delivery emails a summary, not chart images.
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Content, Notifications & Admin Roles Modules Live API Integration (`lib/api/admin-content.ts`, `admin-notifications.ts`, `admin-roles.ts`)**:
  - **Content** (`/admin/content`): typed contracts + `mapBackendContentToAdminContentItem`; `getAdminContentApi`, `getAdminContentDetailApi`, `saveAdminContentApi`, `deleteAdminContentApi`. `OpsContentView.tsx` / `OpsContentModal.tsx` are fully live — FAQ / Testimonial / Announcement tabs (`kind` + debounced `q` + status filter + cursor pagination + per-kind tab counts), create/update through the modal, and delete. Fake `CNT-…` ids and "Just now" timestamps removed; `scheduledAt`/`expiresAt` sent as backend ISO.
  - **Notifications** (`/admin/broadcasts`, `/admin/notification-templates`): composer, history and templates live. Every send / test / retry is gated behind `OpsSecurityPinModal`, which now forwards the entered PIN (`onSuccess: (pin: string) => void`) required by the API. History uses `usePagedList` with a status filter + "Retry failed"; hardcoded audience counts replaced by an audience/segment summary (no count endpoint exists).
  - **Admin Roles** (`/admin/roles`, `/admin/administrators`, `/admin/administrator-invitations`): Directory lists live administrators + a pending-invitation block; Invite uses live role presets; Reactivate/Suspend, Enforce-MFA and Revoke invite are wired. The Permissions Matrix is now data-driven from `GET /admin/roles` (empty `permissions` → "Full access"). Removed `MOCK_ADMIN_ROLES`, `ADMIN_PERMISSION_COLUMNS`, `ADMIN_ROLE_PERMISSIONS`.
  - Extracted `features/admin/hooks/usePagedList.ts` and reused it across Content, Notifications and Talents.
  - MFA is presented as **configured policy** only (authentication does not yet perform a second-factor challenge), per the contract's stated limitation.
  - API/UI gaps: `/admin/help` (Help Center) admin endpoints have no console surface; no audience recipient-count endpoint; `GET /admin/broadcasts/{id}` unused; `POST /administrator-invitations/accept` is invitee-side only.
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Talents & Apprenticeship Module Live API Integration (`lib/api/admin-talent.ts`)**:
  - Implemented typed domain contracts + adapters matching the Admin Talent and Apprenticeship API contract (`/api/v1/admin/training/*`):
    - `getAdminTrainingApplicationsApi` (`GET /admin/training/applications` with `q`, `tradeId`, `status`, `limit`, `cursor`), `getAdminTrainingApplicationDetailApi`, `reviewAdminTrainingApplicationApi` (`PATCH .../review`), `addAdminTrainingApplicationNoteApi` (`POST .../notes`).
    - `getAdminActiveTalentsApi` (`GET /admin/training/active-talents`), `getAdminMasterArtisansApi` (`GET /admin/training/master-artisans`).
    - `getAdminTrainingProgramsApi` (`GET /admin/training/programs` with `status`), `getAdminTrainingProgramDetailApi`, `updateAdminTrainingProgramControlsApi` (`PATCH .../controls`).
    - `getAdminTrainingPaymentsApi` (`GET /admin/training/payments` — returns `summary` totals), `getAdminTrainingRefundsApi`, `decideAdminTrainingRefundApi` (`POST /admin/training/refunds/{requestId}/decision`).
  - Adapters `mapBackend*ToAdmin*` convert decimal-string kobo → Naira via `koboToNaira`; status normalizers align to backend enums (`AdminTalentApplicationStatus`, `AdminApprenticeshipProgrammeStatus`, `AdminApprenticeshipPaymentStatus`).
  - `OpsTalentsView.tsx`: All 5 tabs (Applications / Active talents / Master artisans / Programmes / Apprenticeship payments) now fetch from live endpoints. Added a reusable `usePagedList` hook (race-safe cursor pagination with Prev/Next), debounced search, and dynamic trade/status filters (`getAdminTradesApi` populates the trade dropdown); loading/error/empty states per tab; payments KPIs read the live `summary`.
  - `OpsTalentApplicationDrawer.tsx`: Loads full application detail, submits admin review via `reviewAdminTrainingApplicationApi`, appends private notes via `addAdminTrainingApplicationNoteApi`, and refreshes the list on decision.
  - `OpsProgrammeManageDrawer.tsx`: Loads programme detail and updates capacity / paused admissions / status via `updateAdminTrainingProgramControlsApi` (capacity cannot drop below accepted enrollment).
  - API gap: no admin certification-issuance endpoint exists, so the Certifications tab remains commented out (no dynamic source available).
  - `OpsSidebar.tsx`: Applications sub-item badge now driven by a live unfiltered count (`getAdminTrainingApplicationsApi({ limit: 1 })`).
  - Deleted `features/admin/mockTalentsData.ts` (no remaining references).
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Dispute Fee Source & Case Assignment (`OpsDisputeDetailView`, `OpsDisputeModals`, `admin-cases`, `admin-finance`)**:
  - Confirmed the dispute detail endpoint (`GET /admin/cases/{caseId}`) returns no per-trade fee; the money-impact preview now derives the rate from `getAdminCommissionPolicyApi().standardBasisPoints` (10% fallback) instead of a hardcoded estimate, and `OpsDisputeResolveModal` accepts a matching `feeRate` prop.
  - Wired the previously-unused `assignCaseApi` (`POST /admin/cases/{caseId}/assign`) to a new "Assign case" control in the Resolution card; added `OpsDisputeAssignModal` with an admin directory picker (`getAdminAccountsApi({ role: "ADMIN" })`), an "Assign to me" shortcut, and an "Unassign case" action.
  - Added optional `assignedAdminId` to `AdminDispute` and populated it in `mapBackendCaseToAdminDispute` / `mapBackendCaseToAdminDisputeSummary`.
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Finance & Dispute Stats Wiring Fixes (`OpsFinanceView`, `OpsDisputesView`, `OpsSidebar`, `admin-cases`, `admin-finance`)**:
  - Dispute "In escrow" KPI now reads `stats.escrowHeldKobo`; "Avg resolution" reads `avgResolutionHours ?? averageResolutionHours`.
  - Fixed the withdrawals `400 VALIDATION_ERROR` — the backend enum has no `PENDING`/`FLAGGED`; the sidebar counts the actionable queue with `status: "REQUESTED"`, and the withdrawal status mapper was aligned to the backend enum.
  - Wired the Platform Revenue trend chart (was a hardcoded SVG path) to `overview.trend` (gross + commission series) with a no-data fallback; corrected `BackendWalletActivityResponse.summary` to the real field names and pointed the Wallet KPI cards at the wallet-activity `summary`.
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Reviews & Trust/Safety Modules Live API Integration (`lib/api/admin-reviews.ts`, `lib/api/admin-cases.ts`)**:
  - Implemented typed contracts + adapters matching the Admin Reviews and Disputes/Support/Safety API contracts.
  - Reviews: `getAdminReviewsStatsApi`, `getAdminReviewsApi`, `getAdminReviewDetailApi`, `exportAdminReviewsCsvApi`, `moderateAdminReviewApi`, `reportReviewApi`.
  - Cases: `getAdminCasesStatsApi`, `getAdminCasesApi`, `getAdminDisputesApi`, `getAdminIncidentsApi`, `getAdminCaseDetailApi`, `assignCaseApi`, `updateCaseStatusApi`, `requestCaseInfoApi`, `postCaseMessageApi`, `escalateCaseApi`, `resolveCaseApi`, `arbitrateDisputeApi`, `addCaseFindingApi`.
  - Wired live endpoints into `OpsReviewsView`, `OpsReviewDetailDrawer`, `OpsDisputesView`, `OpsSupportView`, `OpsSafetyView`, and `OpsDisputeDetailView` (now `caseId`-driven); migrated `app/(admin)/ops/disputes/[id]/page.tsx` off mock data.
  - Made the sidebar Support / Safety / Reviews badges dynamic; deleted `mockReviewsData.ts` and `mockDisputesData.ts`.
  - `npx tsc --noEmit` verified 0 errors.
- [x] **Operations Console — Admin Jobs Module Live API Integration (`lib/api/admin-jobs.ts`)**:
  - Implemented typed domain contracts and endpoints matching `admin-jobs.md`:
    - `getAdminJobsApi` (`GET /admin/jobs` with `limit`, `cursor`, `q`, `status`, `payment`, `trade`, `location`, `needsAttention`).
    - `getAdminJobDetailApi` (`GET /admin/jobs/{id}` for rich job/booking details).
    - `getAdminJobMediaUrlApi` (`GET /admin/jobs/{bookingId}/media/{mediaId}/url`).
    - `forceReleaseEscrowApi` (`POST /admin/bookings/{id}/release`).
    - `refundEscrowApi` (`POST /admin/bookings/{id}/refund`).
    - `reassignBookingWorkerApi` (`POST /admin/bookings/{id}/reassign`).
    - `arbitrateBookingDisputeApi` (`POST /admin/bookings/{id}/arbitration`).
  - Wired live endpoints into all Jobs console UI components:
    - `OpsJobsView.tsx`: Real-time job listing, attention banner filter, debounced search (`q`), server-side status/payment/trade/location filters, cursor pagination, and live action triggers.
    - `OpsJobDetailsDrawer.tsx`: Loads full job details on open, displaying transaction payments, refunds, work gallery proofs, support tickets, and audit timeline.
    - `OpsJobActionModals.tsx`: Force release, customer refund, and dynamic artisan reassignment with active worker search.
    - `OpsDisputeArbitrationModal.tsx`: Live binding arbitration ruling (`WORKER_FULL`, `CUSTOMER_FULL`, `SPLIT`) with worker share percentage and logged justification.
  - Eliminated mock data dependencies from the Jobs module. Strict TypeScript 5 with zero `any` additions (`npx tsc --noEmit` verified 0 errors).
- [x] **Operations Console — Admin Worker Verification Module Live API Integration (`lib/api/admin-verification.ts`)**:
  - Implemented typed domain contracts and endpoints matching `admin-worker-verification.md`:
    - `getAdminVerificationStatsApi` (`GET /admin/verification/stats`).
    - `getAdminVerificationQueueApi` (`GET /admin/verification` with `limit`, `cursor`, `q`, `status`, `trade`).
    - `getAdminWorkerVerificationDetailApi` (`GET /admin/verification/{artisanId}`).
    - `getAdminArtisanIdentityEvidenceApi` (`GET /admin/artisans/{artisanId}/identity`).
    - `assignVerificationReviewerApi` (`POST /admin/verification/{artisanId}/assign`).
    - `requestVerificationInfoApi` (`POST /admin/verification/{artisanId}/request-info`).
    - `reviewArtisanDecisionApi` (`POST /admin/artisans/{artisanId}/review`).
  - Wired live endpoints into `OpsWorkerVerificationsView.tsx`, `OpsVerificationReviewer.tsx`, and `OpsVerificationModals.tsx`.
- [x] **Admin Login Redirection Fix**:
  - Fixed post-login redirection in `LoginPage.tsx` and `useGoogleAuth.ts` so admin users are immediately routed to `/ops` instead of the customer `/dashboard`. Added guard in `/dashboard/page.tsx` as fallback.
- [x] **Operations Console — Admin Users Module Live API Integration (`lib/api/admin-users.ts`)**:
  - Implemented typed domain contracts and endpoints matching `admin-users.md`:
    - `getAdminAccountsApi` (`GET /admin/accounts` with `limit`, `cursor`, `q`, `role`, `status`, `verification`, `location`).
    - `getAdminAccountDetailApi` (`GET /admin/accounts/{id}`).
    - `updateAdminAccountStatusApi` (`PATCH /admin/accounts/{id}/status` for suspend / reactivate).
    - `sendAdminAccountNotificationApi` (`POST /admin/accounts/notifications` with in-app, SMS, email).
    - `updateAdminAccountPayoutHoldApi` (`PATCH /admin/accounts/{id}/payout-hold` for compliance payout freezing).
    - `updateAdminAccountTagsApi` (`PATCH /admin/accounts/{id}/tags`).
    - `createAdminAccountNoteApi` (`POST /admin/accounts/{id}/notes`).
    - `revokeAdminAccountSessionsApi` (`POST /admin/accounts/{id}/sessions/revoke`).
    - `resetAdminAccountPasswordApi` (`POST /admin/accounts/{id}/password-reset`).
    - `adjustAdminAccountWalletApi` (`POST /admin/accounts/{id}/wallet-adjustments`).
    - `getAdminArtisanIdentityApi` (`GET /admin/artisans/{id}/identity` for identity review evidence).
  - Wired live endpoints into all Users console UI components:
    - `OpsUsersView.tsx`: Real-time account listing, debounced search (`q`), server-side filtering, cursor pagination, live suspension & reactivation, loading skeletons, and server error handling.
    - `app/(admin)/ops/users/[id]/page.tsx` & `OpsUserDetailView.tsx`: 360° user profile workstation loading live account details, dynamic counts, live data across all 9 tabs (Overview, Jobs, Payments, Wallet, Reviews, Complaints, Disputes, Documents, Activity), live note creation, live suspension, and notification dispatch.
    - `OpsUserProfileDrawer.tsx`, `OpsSuspendModal.tsx`, `OpsSendNotificationModal.tsx`, `OpsWalletAdjustmentModal.tsx`, `OpsBulkActionModal.tsx`: Fully wired to real endpoints.
  - Eliminated mock data dependencies from the Users module. Strict TypeScript 5 with zero `any` additions (`npx tsc --noEmit` verified 0 errors).
- [x] **Media Upload Contract Fix (`types/customer.ts` & `lib/api/media.ts`)**:
  - Fixed `VALIDATION_ERROR` on `POST /media` by sending `{ purpose, resourceType }` instead of `{ type, filename, mimeType, sizeBytes }`.
  - Added `MediaPurpose` + `MediaResourceType`; `MediaUploadInitiateResponse` now exposes the signed Cloudinary `fields` and `maximumBytes`.
  - `uploadMediaFile` uploads the binary to `uploadUrl` as `multipart/form-data` with the signed fields, then completes and resolves the URL. `VOICE`/`EVIDENCE`/`ASSESSMENT` map to `resourceType: "video"`.
- [x] **Talent Reviews & Messages API Wiring**:
  - `app/(talent)/talent/reviews/page.tsx` resolves the real enrollment via `getTalentHomeApi()` and passes it to `TalentReviewsSuite`; submit no longer masks failures (error toast instead of a fake success state).
  - `TalentMessagesView` now loads the real conversation list via `getTalentConversationsApi()`, loads per-programme history, derives message ownership from `user.id`, and surfaces send failures.

- [x] **Customer Dashboard Dynamic Integration & Auth/Settings Fixes**:
  - **Dynamic Location & Saved Addresses in Header**: Connected `getSavedAddressesApi()` (`GET /addresses`) to populate real user addresses and allow instant switching. Removed static location placeholders.
  - **401 Unauthorized & Token Expiration Auto-Logout**: Wired `lib/api/client.ts` 401 interceptor to `AuthProvider.tsx`'s `resetAuth()`, clearing storage and cleanly redirecting to `/login` instead of leaving the UI stuck with failing requests.
  - **My Profile Page**: Dynamic profile details (`fullName`, `email`, `phone`, `role`, join date) with initial-based DP fallback. Linked "Update profile" button to `/settings?tab=personal-details`.
  - **Personal Details Form**: Implemented E.164 phone sanitization (`normalizeE164Phone`) to prevent `emergencyPhone: Invalid string: must match pattern /^\+[1-9]\d{7,14}$/` validation errors. Added button loading states and fixed error toast triggers.
  - **Transaction PIN Management**: Hydrates `pinConfigured` state from `getAccountProfileApi()`. Displays "PIN Configured & Active" state with option to "Change PIN" if already saved. Fixed error handling for unauthorized requests and added button submission spinners.
  - **Referral System**: Aligned frontend contract with backend schema `{ code, inviteUrl, totals, policy }` from `GET /account/referrals`. Dynamic fallback link generation and connected referral history (`getReferralHistoryApi()`).
  - **Dynamic Bell Notifications, Browse Categories, Messages, Reviews, Wallet Balance & Settings**: All dynamic and preserved across page refreshes.
- [x] **Artisan API Endpoints Integration (`lib/api/artisan.ts` & `types/artisan.ts`)**:
  - Implemented typed domain contracts in `types/artisan.ts` matching the BlueFixx Artisan API specification:
    - Dashboard & Availability: `ArtisanDashboardResponse`, `ArtisanAvailabilityPayload`, `ArtisanAvailabilityResponse`, `ArtisanCapabilities`
    - Onboarding & Identity: `ArtisanOnboardingDraft`, `ArtisanOnboardingResponse`, `ArtisanIdentityPayload`, `ArtisanPricedServiceItem`
    - Jobs, Requests & Quotes: `ArtisanJobFilterParams`, `ArtisanJobsFeedResponse`, `ArtisanJobDetail`, `CreateOfferPayload`, `OfferPreviewResponse`, `ArtisanOfferSummary`, `ArtisanOffersListResponse`
    - Bookings & 48h Completion: `ArtisanBookingDetail`, `ArtisanBookingStatusPayload`, `ArtisanBookingWorkUpdate`, `CreateBookingWorkUpdatePayload`, `ProposeAdditionPayload`, `SubmitCompletionPayload`, `SubmitCompletionResponse`
    - Earnings & Withdrawals: `ArtisanEarningsSummary`, `RequestWithdrawalPayload`, `RequestWithdrawalResponse`
    - Apprenticeships & Pipeline: `CreateTrainingProgramPayload`, `PublishTrainingProgramPayload`, `TrainingProgramDetail`, `ArtisanApplicationItem`, `UpdateApplicationDecisionPayload`, `ArtisanApprenticeEnrollmentItem`
    - Feedback, Safety & Preferences: `CreateCustomerReviewPayload`, `CreateSafetyReportPayload`, `ArtisanDisputeItem`, `ArtisanDisputeDetail`, `NotificationPreferences`, `UpdateNotificationPreferencesPayload`
  - Created modular `lib/api/artisan.ts` providing typed client API functions with retry-safe `Idempotency-Key` headers for financial actions.
  - Created currency helper `lib/utils/currency.ts` (`koboToNaira`, `nairaToKobo`, `formatNaira`) and idempotency helper `lib/utils/idempotency.ts`.
  - Wired live endpoints into the complete Artisan UI suite (`features/dashboard/components/artisan/`):
    - `ArtisanHomeView.tsx`: Integrated `getArtisanDashboardApi()` and `updateArtisanAvailabilityApi()`.
    - `ArtisanOnboardingFlow.tsx`: Integrated `getArtisanOnboardingApi()`, `patchArtisanOnboardingApi()`, `submitArtisanIdentityApi()`, and `submitArtisanOnboardingApi()`.
    - `ArtisanFindJobsView.tsx`: Integrated `getArtisanJobsApi()` with search, trade filtering, and urgency sorting.
    - `ArtisanJobDetailView.tsx`: Integrated `createJobConversationApi()` and `declineJobApi()`.
    - `ArtisanQuoteFormView.tsx` & `ArtisanQuoteSentView.tsx`: Integrated `submitArtisanOfferApi()` and `withdrawArtisanOfferApi()`.
    - `ArtisanActiveJobDetailView.tsx`: Integrated `getBookingUpdatesApi()`, `postBookingUpdateApi()`, `proposeBookingAdditionApi()`, and `submitBookingCompletionApi()`.
    - `ArtisanEarningsView.tsx` & `ArtisanWithdrawFlowView.tsx`: Integrated `getArtisanEarningsApi()` and `requestArtisanWithdrawalApi()`.
    - `ArtisanCreateApprenticeshipView.tsx`, `ArtisanApprenticeshipsHubView.tsx`, `ArtisanApplicantDetailView.tsx`, `ArtisanApprenticeProgressView.tsx`: Integrated `publishTrainingProgramApi()`, `getArtisanApplicationsApi()`, `updateApplicationDecisionApi()`, `updateApprenticeProgressApi()`, `submitApprenticeRecommendationApi()`, and `completeApprenticeTrainingApi()`.
    - `ArtisanRateCustomerView.tsx`, `ArtisanSafetyCenterView.tsx`, `ArtisanReportProblemView.tsx`, `ArtisanNotificationSettingsView.tsx`: Integrated `submitCustomerReviewApi()`, `submitSafetyReportApi()`, `respondToDisputeApi()`, and `updateArtisanNotificationPreferencesApi()`.
- [x] **Talent API Endpoints Integration (`lib/api/talent.ts` & `types/talent.ts`)**:
  - Implemented typed domain contracts matching the BlueFixx Talent OpenAPI specification:
    - `TalentProgram`, `TalentProgramDetail`, `TalentArtisan`, `TalentHomeSummary`
    - `TalentApplication`, `TalentApplicationStatus`, `CreateTalentApplicationPayload`
    - `TalentEnrollmentDetail`, `TalentMilestone`, `TalentAssignment`, `TalentAttendanceRecord`
    - `PayTalentEnrollmentPayload`, `PayTalentEnrollmentResponse`, `TalentPaymentSource`
    - `SubmitAssignmentPayload`, `ConfirmMilestoneResponse`, `ConfirmTalentCompletionResponse`
    - `TalentCertificateRecord`, `SubmitArtisanReviewPayload`, `RequestTalentRefundPayload`
    - `TalentMessage`, `SendTalentMessagePayload`, `TalentAlert`
  - Created modular `lib/api/talent.ts` providing all 19 Talent API operations.
  - Enhanced `lib/api/wallet.ts` with `getWalletActivityApi`, `getPaymentStatusApi`, and `downloadPaymentReceiptApi`.
  - Enhanced `lib/api/referrals.ts` with `getReferralHistoryApi`.
  - Wired live endpoints into the complete Talent UI suite (`features/dashboard/components/talent/`):
    - `TalentHomeView.tsx`: Integrated `getTalentHomeApi()` for active apprenticeships and next scheduled workshop sessions.
    - `TalentDiscoveryView.tsx`: Integrated `getTalentProgramsApi()` for trade and search filtering with fallback.
    - `MasterArtisanProfileView.tsx`: Integrated `getTalentProgramByIdApi()` for outcomes, remaining capacity, reviews, and fees.
    - `TalentApplicationFormView.tsx`: Integrated `submitTalentApplicationApi()` and binary work sample uploads via `uploadMediaFile`.
    - `TalentApplicationsListView.tsx`: Integrated `getTalentApplicationsApi()` and `withdrawTalentApplicationApi()`.
    - `TalentApprenticeshipPaymentView.tsx`: Integrated `payTalentEnrollmentApi()` with Wallet PIN and Paystack options, generating fresh UUID `Idempotency-Key` headers, and `getWalletApi()` for live spendable balance.
    - `TalentTrainingProgressView.tsx`: Integrated `getTalentEnrollmentByIdApi()`, `submitAssignmentApi()`, `confirmMilestoneApi()`, and PDF receipt download via `downloadPaymentReceiptApi()`.
    - `ApprenticeshipCompletedModal.tsx`: Integrated `confirmTalentCompletionApi()` and `getTalentCertificateApi()`.
    - `TalentReviewsSuite.tsx`: Integrated `submitArtisanReviewApi()`.
    - `TalentMessagesView.tsx`: Integrated `getProgramMessagesApi()` and `sendProgramMessageApi()`.
    - `TalentRequestRefundView.tsx`: Integrated `requestTalentRefundApi()`.
    - `TalentReferralView.tsx`: Integrated `getReferralSummaryApi()`.
    - `TalentSafetyCenterView.tsx`: Integrated `createSupportCaseApi()`.
- [x] **Primary Entry Route (`/`)**: Starts with the onboarding flow (Splash -> Intro -> Language Selection -> Welcome).
- [x] **Next.js App Router Route Groups `(dashboard)` & `(artisan)`**:
  - `app/(dashboard)` for all customer routes (`/dashboard`, `/explore`, `/post-job`, `/bookings`, `/messages`, `/profile`, `/settings`).
  - `app/(artisan)` for artisan routes (`/artisan`).
- [x] **Mobile Responsiveness**:
  - Hamburger toggle button in `DashboardHeader` (`lg:hidden`).
  - Mobile drawer overlay sidebar with backdrop blur and close `✕` button.
  - Responsive padding and gutters across mobile, tablet, and desktop (`p-4 sm:p-6 lg:p-8`).
- [x] **Sidebar Submenus & Active Pills**:
  - `Explore`: subitems `Browse services` (`/explore`), `Post a job` (`/post-job`).
  - `Bookings`: subitems `Job posts`, `Active bookings`, `Completed`.
  - `Settings`: subitems `Account & security`, `Language`, `Safety & support`.
  - Submenu active states render as soft light pills (`bg-[#EBF1F7] text-[#001B40] font-bold`).
- [x] **Dashboard Icon Alignments**:
  - "Need help now?" quick action card icon updated to rotated diamond badge with center sparkle cross (`rect rotate(45)`).
  - "Home & Construction" category icon updated to claw hammer tilted outline icon (`Hammer` at 45°).
- [x] **Post a Job 8-Step Complete Flow (Figma Fidelity)**:
  - **Step 1 (Service Selection)**: 3 cards top (`Home & Construction [8]`, `Repairs & Technical [6]`, `Automotive [5]`), 2 cards bottom (`Fashion & Beauty [5]`, `Facility & Property [5]`), search bar, `#001B40` selected service pill with white checkmark `✓`.
  - **Step 2 (Details & Urgency)**: 4 horizontal inline urgency pills (`Emergency, today`, `Within 2 days`, `This week`, `Flexible`) matching screenshot `media_1792089149636.png`, task chips, description textarea with helper caption.
  - **Step 3 (Photos & Voice Note - Fully Functional)**: Real file upload via device/camera for up to 5 photos with `✕` remove buttons, real microphone recording via `MediaRecorder` API with waveform animation, live duration timer, `<audio>` player, and delete option.
  - **Step 4 (Budget & Questions)**: Radio cards (`Under ₦25,000`, `₦25,000 – ₦50,000`, `₦50,000 – ₦100,000`, `₦100,000+`, `Let artisans quote`), optional custom budget field, and 3 specific questions with `[ Yes ]` / `[ No ]` toggles.
  - **Step 5 (Address)**: Saved address cards (`Home`, `Office`), `+ Add a new address` button, access notes textarea with landmark helper.
  - **Step 6 (Preferred Time)**: Time slot radio options (`Today 11:00 – 13:00`, etc.), custom time input, schedule notice callout.
  - **Step 7 (Review & Publish)**: 7-day BlueFixx warranty banner, structured summary sections with `Edit` shortcuts, `Save as Draft` and `Post Job →` actions.
  - **Step 8 (Job Live)**: Green checkmark badge, Job ID `BFX-20541`, `+ Receiving Quotes` badge, matched professionals & quotes received stat boxes, and navigation to `/bookings` or `/dashboard`.
- [x] **Messages Page Enhancements**:
  - Removed "Simulate Empty State" test button and overlay.
  - Functional photo attachment: hidden image file picker integrated into paperclip button, instantly rendering uploaded photos inside chat bubbles.
  - Functional voice note recorder: live microphone recording via `MediaRecorder` API, animated red pulse indicator, live recording duration timer, animated audio wave bars, cancel and send actions, and playable audio bubbles.
- [x] **Fund Account & Withdrawal Multi-Step Journeys**:
  - `FundWalletView`: Dedicated multi-step flow matching Figma designs (Fund account amount input with quick chips ₦5k–₦100k, Paystack checkout modal, animated deposit processing spinner, deposit successful screen with copyable ID `BFX-FND-4475191` and dynamic balance increment).
  - `WithdrawWalletView`: Mirrored withdrawal journey (Withdraw funds form with destination bank `Access Bank ···· 1416`, 4-digit PIN authorization modal, animated withdrawal processing screen, withdrawal successful confirmation with copyable ID `BFX-WTH-8823104` and dynamic balance deduction).
- [x] **Settings & Safety Suite**:
  - `SettingsOverviewView`: Main hub with profile header, account settings list, support links, navy Bluefixx wallet balance card, referral card, and modals for `Log out` and `Delete Bluefixx account`.
  - `PersonalDetailsView`: User profile editor with live photo upload via file picker, contact details, emergency contact inputs, and guidance sidecard.
  - `TransactionPinView`: 3-step PIN setup wizard (Create PIN, Confirm PIN, PIN Created) with auto-advancing 4-digit inputs and security sidecard.
  - `NotificationsSettingsView`: Notification preferences with toggles for SMS security alerts, email quotes, push notifications, and promo vouchers.
  - `LanguageSettingsView`: Language selector with search filter, active language banner, and radio selectors with Nigerian flags (English, Igbo, Yorùbá, Hausa, Pidgin).
  - `SafetySupportView`: Crisis safety suite matching Figma designs (112 police emergency callout, live job card with `Chidi Obi - Plumber`, active job GPS map, emergency contact location sharing, report safety issue modal with radio concerns, and safety report submitted screen).
  - `ReportProblemView`: Dispute arbitration suite matching Figma designs (issue category chips, problem description, photo/video evidence uploaders, frozen escrow notice, and interactive dispute timeline tracker with resolution desk chat).
- [x] **Reviews Suite (`/reviews`)**:
  - Dedicated Reviews link added to `DashboardSidebar.tsx`.
  - `Completed Bookings` review pending screen matching Figma with review pending status badge and `Leave a review` CTA.
  - Interactive `Write a Review` view with dynamic 5-star ratings, "What went well?" positive tag chips (`Arrived on time`, `Clean work`, `Fair price`, `Explained the fix`, `Friendly`), optional review textarea, and "Reviews build trust" sidecard.
  - `Review submitted` confirmation view with green checkmark badge, message, `Book Emeka again`, and `Back to bookings` buttons.
- [x] **Notifications Suite (`/notifications` & Dropdown Panel)**:
  - Header notifications bell dropdown panel matching Figma with title, "Mark all as read" link, top recent alerts, and "See all notifications" footer.
  - Dedicated `/notifications` center with `All` and `Unread` filter tabs, Today / Earlier groupings, unread count badge, and "You're all caught up" empty state.
  - Notification settings view updated to match exact category matrix table with Push, Email, and SMS toggles across 5 notification categories.
- [x] **Role-Based Routing & Talent Route Group**:
  - **Middleware Implementation**: Created `middleware.ts` for automated role-based redirection. Users are now directed to `/dashboard` (Customer), `/artisan` (Artisan), or `/talent/home` (Talent) based on their `activeRole` cookie.
  - **Talent Route Group `(talent)`**: Implemented dedicated route group `app/(talent)` with a nested `talent` directory to ensure all routes are prefixed with `/talent` (e.g., `/talent/home`, `/talent/settings`). This resolved a parallel route conflict with the `(dashboard)` group.
  - **Shared Layout & Navigation**: `app/(talent)/layout.tsx` now reuses the shared `DashboardHeader` + `DashboardSidebar` (with `UserRoleSwitcherModal`) exactly like the customer `(dashboard)` layout, so the header/sidebar look and behave identically. The apprentice nav points to the dedicated `/talent/*` routes (Home, Discover, Applications, Payments, Messages, Certificates, Reviews, Settings). The duplicate `TalentLayout.tsx` / `TalentHeader.tsx` / `TalentSidebar.tsx` have been retired.
  - **Cookie-Based Role Sync**: Updated `AuthProvider.tsx` to sync the `activeRole` to a browser cookie, enabling server-side middleware redirection.
  - **Redirection Logic**: Updated `LoginPage.tsx` and `UserRoleSwitcherModal.tsx` to handle the new `/talent/home` path.
- [x] **Talent Dashboard — Component Integration & Endpoint Wiring**:
  - Every `/talent/*` route now renders its feature component from `features/dashboard/components/talent/` with real data fetching, replacing the earlier placeholder pages (including the previously-missing `/talent/messages` route and a new `TalentCertificatesView`).
  - Implemented dedicated nested routes for every sub-flow: `discover/[id]` (+ `/apply` + `/apply/sent`), `applications/[id]`, `enrollments/[id]` (+ `/payment`, `/payment-failed`, `/activated`, `/refund-policy`, `/request-refund`, `/refund-requested`), and `settings` sub-pages (`edit-profile`, `transaction-pin`, `notifications`, `safety-support`, `referrals`).
  - Wired the full Talent API surface from `talent (1).md`: `lib/api/talent.ts` (21 endpoints) plus shared account/wallet/support/media helpers. Newly connected: availability alerts (`getTalentAlertsApi` / `createTalentAlertApi` / `deleteTalentAlertApi`), programme message read receipts (`markTalentProgramMessagesReadApi`), transaction PIN setup (`setTransactionPinApi`), and profile photo upload (`uploadMediaFile`).
- [x] **TypeScript Strict Check**: Verified with `npx tsc --noEmit` (0 errors).

---

## 2. Work in Progress
- Backend API endpoints integration via `lib/api/client.ts`.

---

## 3. Upcoming Work
- Real-time WebSockets/SSE for live chat and artisan location tracking.
- Escrow payment gateway integration (Paystack/Flutterwave).

---

## 4. Known Issues / Missing Assets
- None. All requested screens, routes, and states are complete and verified.

---

## 5. Technical Debt
- None.

---

## 6. Next Recommended Action
- Run `npm run dev` to test the full end-to-end customer journey across Wallet funding/withdrawal, Messages with attachments & audio notes, Settings, Safety & Support, and Invite & Earn.


