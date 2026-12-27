# Frelio hosted beta deployment

27 December 2026 · South Africa · **Backend deployed. Hold signed APK and web release.**

Later evidence in [FR-BETA-001](FR-BETA-001.md) confirms hosted iPhone registration and automatic dashboard entry. Temporary test access was removed and both founder allowlist entries remain. The following records the original deployment.

The founder approved the 14 migrations, `delete-account`, beta Auth configuration and synthetic testing after the dry run. No purchase, source push, signed build, website publication, external mail or tester invitation occurred. The existing production project was excluded from database and function operations. No production records were copied.

## Deployment record

| Check | Evidence |
| --- | --- |
| Target | [frelio-beta](https://supabase.com/dashboard/project/glrvpyvyiprhsfyhuhzh) · `glrvpyvyiprhsfyhuhzh` · active and healthy · eu-west-1 · PostgreSQL 17.12 · Free organization |
| Baseline | Zero public relations and functions, custom Auth user triggers, Auth users, Storage objects, migration entries and Edge Functions. No private schema. |
| Source | Clean starting commit `ee971b869392d32881555a620ff2e4de12c81e8f`. Git tree `1666aa805913c01bd8d1c79304ac05b0d35f3253` for [migrations](../supabase/migrations), `34f39c622ea8d3d8e9c455faf59d71efcacef660` for [deletion](../supabase/functions/delete-account). No SQL or function source changes. |
| Target protection | The ignored CLI link and local dotenv URL both point to production. Left untouched. Used separate temporary CLI working directories and explicit `--remote=glrvpyvyiprhsfyhuhzh` throughout. The CLI labels the beta project's main instance “production” in config output. Identity was verified by project name, ref and API origin. |
| Plan and execution | CLI 3.6.0 `db push --dry-run --skip-vault` selected exactly 14 files from `20261212000100` through `20261221211000`, ordered by version. After approval applied that set once with Vault skipped, no seeds or roles. History has all 14 versions. Repeat dry run returned `upToDate=true` and an empty list. |
| Functions | Only `delete-account` v1 ACTIVE, gateway JWT verification on. The handler validates the same bearer through Auth and checks identity, confirmation and fresh password proof. Assistant absent. No live AI provider or paid subscriptions activated. |

## Verification

All 11 public tables have RLS enabled. The catalog has 38 policies, 32 valid indexes and 71 validated constraints. Advisors at deployment showed no warning or error. Informational findings covered 15 unused indexes on the new database and three policy-free private AI tables (access, catalog and limits). Keep their default denial in place. Health returned no findings.

| Run | Result and scope |
| --- | --- |
| Hosted [SQL suites 001–008](../supabase/tests) | **201/201 passed** across catalog, provisioning, two-owner RLS, grants, composite keys, indexes, billing snapshots, Auth cascades, currency and nonfinite-number rejection, AI data isolation and workspace queries. |
| Beta workflow run | **42/42 passed**, including supporting unit checks. Seven test files covered remediation, clients, projects, tasks and milestones, expenses, invoices and dashboard consistency. Tested lost responses, stale writes, imports, retries, restart, account switching, independent currencies, reporting periods, paid receipt protection, totals and atomic rollback. |
| Hosted deletion | Paid invoice edits, reversal, line changes and deletes rejected. Wrong owner returned 403 and incorrect confirmation 400. Correct confirmation deleted the account. Old session saw no profile or invoices, user lookup and refresh failed, second owner survived. Client checks rejected wrong passwords and switched accounts. |
| Cleanup | Removed only this run's generated fixtures. Final counts were zero for Auth users and sessions, workspaces, profiles, clients, expenses and invoices. No pgTAP extension remained. This does not certify erasure from provider logs or backups. |
| Local regression | **146/146 passed**, no skips. Separate populated upgrade and concurrent registration test passed. `npx expo lint`, `npx tsc --noEmit` and Android and web exports passed. Feedback tests checked reviewed mail drafts, recipient validation, categories and opt-in diagnostics. Inbox delivery remains open. |

**Test boundaries.** Initial hosted pgTAP attempts failed because the temporary CLI login lacked the expected search path and privileges. In disposable copies only, start each transaction with `SET LOCAL ROLE postgres` and `SET LOCAL search_path=public,extensions`. Replace administrative `RESET ROLE` with `SET LOCAL ROLE postgres`. Keep the original anonymous, authenticated and service role checks, assertions and rollbacks. No permanent grants were added.

The application run used an in-memory adaptation of the local harness with the pinned beta origin, public key, longer UI wait and password sign-in to preconfirmed synthetic Auth fixtures. This exercised hosted PostgREST, Auth and Edge requests without sending signup mail. Some asynchronous React updates emitted act warnings. Existing test names still say local. Device APIs were simulated. No hosted signup, email link or Safari acceptance can be inferred.

## Authentication and delivery

- Email and password enabled. Confirmation required. Anonymous, phone and listed social providers disabled. Raised the beta password minimum from six to eight to match the app. Scoped config diff returned zero pending declared changes. Public signup is enabled. Before external use, restrict enrollment to approved accounts and test rejection of an unapproved address. APK possession alone does not control signup.
- Added the exact Android return `frelio://auth/callback`. Keep the hosted HTTPS confirmation link and same-install PKCE. No wildcard, LAN, Expo Go or web callback added. The existing Site URL remains `http://localhost:3000`. Replace with a controlled HTTPS fallback before mail testing. See [redirect rules](https://supabase.com/docs/guides/auth/redirect-urls) and [Auth setup](../AUTH_SETUP.md).
- Existing custom SMTP is enabled at Brevo on port 587 with a Gmail sender. Supabase reports 30 Auth emails per hour. Provider plan, sender verification and delivery are unconfirmed. No credentials changed. Confirm the approved sender, ownership and free allowance. Disable link tracking and verify receipt at authorized ordinary external inboxes. Use fresh synthetic signups, duplicate signup, confirmation, resend, reset, expired and replayed links, wrong device, old password rejection and fresh login. Test cold and warm APK opens. Record redacted delivery times and outcomes only.
- Feedback uses the device mail app, independently of Auth SMTP. Provide a monitored support address, test a synthetic draft end to end and verify triage, withdrawal and deletion intake. The export used a reserved invalid address.

## Environment and distribution

| Environment | Required configuration |
| --- | --- |
| Development | Use [start-local.ps1](../scripts/start-local.ps1) with Docker. The client now accepts local HTTP loopback or private IPv4 on port 54321 for unnamed or development runs. The existing hosted dotenv URL leaves development disconnected. Never run an implicit linked remote command. |
| Android beta | Use the existing **preview** profile, internal APK, EAS preview environment. The profile named **beta** is a store AAB and also uses preview infrastructure. Both are pinned to `glrvpyvyiprhsfyhuhzh.supabase.co` at build and client initialization. Set `FRELIO_APPROVED_HOST` to that hostname, `EXPO_PUBLIC_SUPABASE_URL` to its HTTPS origin, one public key variable to the project's publishable key and `EXPO_PUBLIC_SUPPORT_EMAIL` to the monitored address. Keep assistant disabled and development social auth false. |
| Production | Separate production profile and environment. Rejects the beta host. No EAS settings, credentials, package identifiers or signing changed. Verify EAS ownership, package and signing continuity before authorizing an APK. |
| iPhone web | **Blocked.** Server-rendered web export compiled. Cross-origin OPTIONS for deletion returned **405** without CORS headers. An approved HTTPS origin, exact origin-scoped preflight and response headers, exact `/auth/callback` URL, browser storage review and real Safari tests are required. Web storage bypasses native encryption. No live web endpoint was created. |

Release-config tests reject switching both approved host and URL to another project. Android bytecode and web client output contained the beta host and publishable key. Neither contained the production ref or local dotenv values. The web server bundle is separate. Verify hosting environment variables before use. [Expo public variables](https://docs.expo.dev/guides/environment-variables/) are bundled into client code. Keep privileged keys out of all client variables. See [Expo APK configuration](https://docs.expo.dev/build-reference/apk/).

## Recovery and free limits

The original beta baseline was empty. A schema-only export of beta public and private schemas restored into a disposable local PostgreSQL database with stub Auth dependencies. Counts matched for tables, RLS, policies, indexes and constraints. The disposable database was dropped. This exercise excludes Auth identities, the Auth trigger, historical data, Storage, secrets and runtime configuration.

1. Before enrollment, assign a recovery owner, recovery time and loss targets. Establish encrypted, access-controlled off-site backups, retention, deletion reconciliation and a full isolated restore rehearsal. Include Auth dependencies, migration history, application data, config and function versions. Keep Storage objects separate. Never use production as a test source.
2. On failure, suspend enrollment and affected writes, preserve redacted evidence and compare history with the pinned source. For an empty replacement use a separately approved isolated target and replay verified migrations. For populated beta restore separately, reconcile later writes and deletions, then retest totals, owner boundaries and cascades. Prefer a reviewed forward repair. Never reset the linked project or overwrite active financial data.
3. The organization is Free and both visible projects are active. [Supabase quotas](https://supabase.com/docs/guides/platform/billing-on-supabase) include two active free projects under the applicable owner limit, 500 MB database per project and 50,000 MAU. Monitor shared usage, egress and function calls. Use local recovery infrastructure. Follow [Free backup guidance](https://supabase.com/docs/guides/platform/backups). [Brevo Free](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) allows 300 daily sends if that plan is confirmed. [Supabase mail limits](https://supabase.com/docs/guides/auth/auth-smtp) also apply.

## Founder decision

**Hold signing and distribution.** The database and tested deletion path passed. Security clearance remains incomplete. The production dependency audit still exits 1 with two high and five moderate package entries and zero critical. Recheck fixes and obtain named residual-risk acceptance against the [prior reachability review](FINAL_BETA_VERIFICATION.md). Backend deployment approval did not close this risk.

Confirm SMTP and test addresses, HTTPS fallback, closed enrollment, monitored support, backup ownership and the privacy and retention decisions in the [release checklist](BETA_RELEASE_CHECKLIST.md). Approve terms, off-device deletion, incident handling and paid-record corrections. Then authorize a controlled signed APK rehearsal separately. Complete the [physical device matrix](PHYSICAL_DEVICE_TEST_MATRIX.md), including offline access, device storage, callbacks, concurrent changes and interrupted deletion, before any distribution. Keep the web route closed pending separate acceptance.
