# Frelio Project Status

Reviewed on 2026-12-15 in the current working tree.

## Executive status

**Phase 3 — Database foundation and deployment closed on 2026-12-15.** [Hosted verification](PHASE_3_RECOVERY.md#hosted-deployment-and-verification) passed after one approved push. Phase 4 is reserved for the next session.

| Stage | Evidence |
| --- | --- |
| Local implementation | Seven original migrations plus two corrections, 11 application tables, 38 RLS policies, Auth provisioning, backfill and refreshed generated types. |
| Local validation | All nine versions applied without reset. Five pgTAP suites and one separate concurrency test passed. |
| Pre-deployment baseline | Frelio `emdhhidnfpmkwuswinnn`, PostgreSQL 17.12. Zero public tables, zero recorded migrations, one Auth user and one identity. No drift from the rehearsed baseline. |
| Recovery | Encrypted backup cutoff 2026-12-15 19:33:17 UTC. Fresh local restore matched before migration. The account received exactly one matching set of provisioned records. All 154 assertions passed on the restored copy. |
| Hosted deployment | CLI completed at 19:46:40 UTC. All nine migrations, 11 RLS-enabled tables, 38 policies and effective grants verified. The existing account and identity were preserved. One correctly linked profile, workspace and preferences row were provisioned. |
| Application integration | Expo SDK 58 uses Supabase Auth. Business records remain in AsyncStorage through `src/services/workspace.tsx`. Cloud business CRUD is deferred to Phase 5. |

## Sequential workflow

The [roadmap](ROADMAP.md) defines completion criteria. Earlier phases established the baseline. Later phases remain queued in this order.

1. Product planning and branding — baseline established
2. Core frontend development — local prototype implemented
3. **Database foundation and deployment — complete and hosted verification passed**
4. Authentication completion — next session, not started
5. Backend and frontend integration
6. Application reliability and synchronization
7. Core feature expansion
8. Premium UI/UX refinement
9. Internal quality assurance
10. External beta testing
11. Monetization and subscriptions
12. Production launch
13. Post-launch growth and AI

## Verification on 2026-12-15

- The encrypted archive decrypted and matched all 37 source tables before deployment. Rehearsed migration hashes and the explicit-target preview matched. Read-only hosted checks after deployment confirmed unchanged Auth and Storage data. The security advisor reported only the existing disabled leaked-password protection warning.

- Local pgTAP passed 154/154 assertions across five suites. The previously failing populated Auth deletion and invoice history cases now pass. Actual cross-user UPDATE and DELETE, anonymous denial, restricted grants, currency changes, non-finite values and all five composite FK indexes are covered.
- The separate populated upgrade test passed with overlapping transactions. It verified backfill, customized records and a preserved invoice. No synthetic users or scratch database remained.
- Local security checks and schema lint returned no findings. Generated types matched the local schema. The performance advisor reported one unused invoice index and no missing FK indexes.
- TypeScript passed and all three ledger tests passed. Expo lint exited successfully with two unused imports in `src/config/supabase.ts` (`AsyncStorage` and `Platform`).
- The 2026-12-13 audit recorded Expo Doctor at 19/20 with seven dependency mismatches. Doctor was not rerun in this review.

## Feature status summary

| Area | Status | Evidence |
|---|---|---|
| Expo Router navigation and protected route structure | Implemented but untested end-to-end | `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/services/navigation.ts` |
| Auth UI and Supabase Auth calls | Implemented but untested against a real project/device | `src/services/auth.tsx`, `src/app/(auth)/`, `src/app/auth/callback.tsx` |
| User-specific local workspace persistence | Implemented but untested across account switching/restart | `src/services/workspace.tsx` |
| Dashboard, clients, projects, tasks, invoices, expenses | Implemented locally; not cloud integrated | `src/app/(tabs)/`, `src/app/edit/[kind].tsx`, detail routes, `src/components/forms/` |
| Ledger calculations | Complete and unit-tested for current cases | `src/services/ledger.ts`, `tests/ledger.test.mjs` |
| Email delivery, PDF invoices, payments, push reminders, sync | Not implemented | `README.md`, `src/app/settings/[section].tsx` |
| Supabase database/RLS | Deployed and verified on the hosted project | [Deployment evidence](PHASE_3_RECOVERY.md#hosted-deployment-and-verification), `supabase/migrations/`, `supabase/tests/` |

## Detailed feature classification

| Feature | Classification | Evidence and remaining work |
|---|---|---|
| Sign-up with email/password | Implemented but untested | `src/services/auth.tsx`; calls `signUp` with a runtime redirect; needs real Supabase/device verification. |
| Email verification/resend | Implemented but untested | `src/app/(auth)/verify-email.tsx`, `src/app/auth/callback.tsx`; redirect allow-list/template/mail delivery remain manual gates. |
| Sign-in/sign-out | Implemented but untested | `src/services/auth.tsx`, `src/app/(auth)/sign-in.tsx`, `src/app/(tabs)/more.tsx`; must test restart, errors, and account switching. |
| Password reset/update | Implemented but untested | `forgot-password.tsx`, `reset-password.tsx`, auth callback; requires real recovery-link test. |
| Protected navigation | Implemented but untested | `src/app/_layout.tsx` uses SDK 58 `Stack.Protected`; needs device/deep-link coverage. |
| Profile hydration | Partially implemented | Auth metadata hydrates a local profile. The local database defines `public.profiles`. The app does not sync it. |
| Onboarding | Implemented locally | `src/app/onboarding.tsx`; completion and mode selection persist locally only. |
| Dashboard metrics/chart/activity | Implemented locally | `src/app/(tabs)/index.tsx`, `src/components/dashboard/`; calculations are covered only by ledger tests. |
| Client CRUD and contact actions | Implemented locally | Client form/detail routes support local CRUD and `mailto:`/`tel:` links; no cloud persistence. |
| Project CRUD/status/tasks/milestones | Implemented locally | Forms use nested device records. Database relationships are defined separately in SQL. |
| Invoice CRUD/status/totals | Implemented locally | Invoice form/detail and ledger calculations work locally; PDF, email, collection, and cloud persistence are missing. |
| Expense CRUD | Implemented locally | Expense form and finance list use local state; no cloud persistence or audit history. |
| Finance search/summaries | Implemented locally | `src/app/(tabs)/finances.tsx`; no exchange-rate conversion and no server reporting. |
| Deadlines and notifications/activity | UI/local behavior only | `deadlines.tsx`, `notifications.tsx`; preferences and seen state are local, with no push/scheduled service. |
| Settings/profile/business/invoicing | Implemented locally | `src/app/settings/[section].tsx`; privacy/terms are placeholder copy and settings do not sync. |
| Demo workspace | UI/local scaffold | Demo/personal modes remain in the data model, but `workspace-defaults.ts` initializes empty records; there is no server demo account or bypass. |
| Database integration | Deferred to Phase 5 | The schema, migrations, RLS and generated types exist. Business operations still use local storage. |
| Automated testing | Partially implemented | Ledger unit tests and local database catalog/two-user tests pass; auth UI, navigation, persistence, and E2E coverage remain absent. |

## Working-tree note

The repository has uncommitted changes in authentication, workspace initialization, and documentation, plus a deleted `src/services/sample-data.ts` and new `src/services/workspace-defaults.ts`. These changes are included in this audit and should be reviewed/committed separately after approval.

