# Known Issues and Risks

## P0 — release blockers

- [Phase 3 hosted verification passed](PHASE_3_RECOVERY.md#hosted-deployment-and-verification). Business records remain in AsyncStorage until Phase 5 integration.
- Hosted identity and public Auth flags were checked on 2026-12-15. SMTP, redirects, Site URL, provider configuration and actual email flows still need verification. The hosted advisor flagged disabled leaked-password protection.

## Phase 3 review notes

- The populated Auth cascade, invoice history, grants, currency and numeric validation, provisioning and missing foreign key indexes are corrected locally. An upgrade encountering incompatible legacy data stops for review. Historical billing details already overwritten cannot be reconstructed from the client record.
- The performance advisor reported `invoices_workspace_client_idx` unused on the empty local stack. Keep its FK coverage and reassess with representative data. Local Vector logging was restarting while PostgreSQL remained healthy.
- The generated composite profile relationship reports `isOneToOne: false`. SQL still enforces one profile per workspace. Verify embedded result shapes and currency-specific rounding before Phase 5 integration.

## P1 — must resolve before closed beta

- `npx expo-doctor` reports seven package version mismatches for the installed SDK 58 metadata: `expo-router`, `react-native-screens`, `@expo/ui`, `expo`, `expo-sqlite`, `expo-status-bar`, and `react-native`. Do not auto-fix without a dependency review.
- Auth session storage is persistent but not encrypted on native platforms; `AUTH_SETUP.md` identifies SecureStore-backed storage as a pre-production decision.
- Account switching/sign-out removes the previous user's local workspace key in `src/services/workspace.tsx`. This prevents stale-data exposure but also destroys local recovery/export data.
- Authentication, email links, password recovery, session restart, and deep links have no automated or device-level tests.
- Production error reporting and audit logging remain open. The encrypted pre-deployment archive depends on the current Windows profile. Recovery on another host and managed PITR have not been verified.

## P2 — important product completeness

- Email delivery, invoice PDF/export, payment collection, reminders/push notifications, scheduled jobs, and cross-device sync are not implemented.
- Privacy policy and terms screens explicitly state that production documents are not published (`src/app/settings/[section].tsx`). Help content is local explanatory copy.
- Business/profile changes are stored locally and are not synchronized with an authenticated profile table.
- Existing data validation is primarily UI/client-side; persisted JSON is only shape-checked at a coarse level.

## P3 — cleanup and polish

- `src/components/` still contains Expo starter/demo-oriented components such as `external-link.tsx`, `web-badge.tsx`, and themed wrappers; usage and removal should be reviewed before launch.
- There are encoding artifacts visible in rendered/source strings such as `couldnâ€™t` and `1â€“7`; audit source encoding and font/rendering paths.
- The repository has uncommitted changes and should be split into reviewable commits after this audit is approved.

