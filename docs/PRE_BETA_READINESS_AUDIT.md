# Frelio pre-beta readiness audit

**21 December 2026 · NO-GO for an external closed beta with real business data**

Audited the local Windows checkout at `207e523` plus **45 modified, one deleted and 28 untracked paths**. The results apply to that working tree. A build from Git HEAD alone would omit work tested here. The target is an invited group using personal accounts on their own iPhones and Android phones, entering real client details, projects and financial records.

## 1. Executive summary

The strongest evidence is for local workspace isolation, linked-record operations and recovery from failed saves. All **128 app tests**, **201 database assertions** and the independent **populated upgrade test** passed. Both native platforms exported production-mode Hermes bundles. Those results are useful for internal QA. They do not establish a working signed release, safe handling of live client data or an accessible external test service.

**Do not invite freelancers yet.** Settings describes business records as device-local even though personal data syncs. The app lacks an account deletion route. Two sessions can silently overwrite a newer expense or client edit. A paid invoice can be changed retroactively without an explicit correction. The password reset message returned to loopback in the local test, and no release-environment callback has been verified. The checkout also lacks a demonstrated signed distribution path.

Keep testing with synthetic data on the local stack. A smaller, tracking-only beta could exclude the assistant, invoice delivery and automated reminders if users are clearly told what is available. That scope still requires the privacy, integrity, account access and release gates below.

**Scope and safety.** Only local Docker services and synthetic accounts were used for business-data tests. There were no hosted database queries, changes to production user data, deployments, new features, fixes, package upgrades, signing operations, store submissions, invitations, Git commits or pushes. The test runner created and removed its own fixtures. Store, hosting, DNS, mail and signing consoles were outside this audit. No paid AI requests were made.

## 2. Component scorecard

Scores describe readiness for the stated beta. They are judgment calls, not pass percentages. **0** means absent or unverified, **1** means blocked, **2** means partially supported with significant gaps, **3** means solid local coverage with release checks open, **4** requires signed-build evidence and **5** requires completed beta acceptance. A high score elsewhere cannot cancel a launch blocker. Findings are identified in sections 4–6.

| Component | /5 | Evidence and remaining gate |
| --- | ---: | --- |
| Authentication, verification and sessions | 2 | Local sign-up, refresh, sign-out, PKCE exchange and password change worked. The local reset redirect failed the app-return check. Real mail, Google and release callbacks are open. D3, D4 |
| Onboarding and demo separation | 3 | Optional setup, resume, linked first records and preferences covered in the harness. Repeat on physical devices. D7 |
| Supabase integrity, RLS and isolation | 3 | Local grants, policies, two-user isolation, cascades and upgrade verified. Hosted parity and restore still open. D1 |
| Clients | 2 | CRUD, import, links and 501-row paging exercised. Concurrent edits lost fields. D2 |
| Projects | 3 | Linked edits, identity, deletion and conflict paths covered locally. D7, N4 |
| Tasks and milestones | 3 | Task state and milestone order/recovery covered. Mobile milestone editing is limited. N2 |
| Invoice generation and payments | 2 | Internal documents, totals, snapshots and atomic writes work locally. Paid values can be rewritten. D5, N1, N3 |
| Expenses | 2 | Categories, linking, retry and totals tested. Confirmed stale amount overwrite. D2 |
| Dashboard and financial calculations | 2 | Representative cents, currencies and partial failures covered. Calendar boundaries and extreme totals need attention. D2, D5, N3, N5 |
| Persistence and switching | 2 | Account partitioning and late-result guards verified. Retention and damaged-cache recovery are unresolved. D6, D8 |
| Assistant | 1 | Local mock and usage controls tested. The external build cannot run the assistant. D9 |
| Navigation, accessibility and consistency | 3 | Route and component tests pass. Touch behavior, screen readers, font scaling and layout need devices. D7, N6 |
| Loading, errors, empty states and connectivity | 2 | Retry and partial availability tested. Persistent local parse failure blocks the workspace. D8, N7 |
| Performance, memory and stability | 2 | Local pagination exercised. Native startup, memory and crash behavior unmeasured. D7, N4 |
| Environment, credentials and dependencies | 2 | Public key classification and static checks completed. Six moderate npm package findings. D1, D6, N8 |
| Privacy, terms and deletion | 1 | Placeholder and contradictory copy, no account deletion entry point. B1, B2 |
| iOS distribution | 1 | Hermes export passed. No configured bundle ID in app.json or verified signed TestFlight artifact. D1, D7 |
| Android distribution | 1 | Hermes export passed. Local generated release variant references debug signing. Signed AAB and Play install unverified. D1, D7 |
| External cohort, feedback and support | 1 | Help is static. No demonstrated tester channel, support owner or rollback drill. D10 |

## 3. Test results and evidence

**Evidence labels** distinguish a fresh **Run**, an additional isolated **Probe**, a **Source** inspection and an **Open** requirement. A passed harness test uses real application logic with replacements for native controls, storage, navigation or services where indicated. No physical or simulated native UI session was run.

### Verification matrix

| Check | Result | What the result establishes |
| --- | --- | --- |
| Node 24.18.0, npm 11.16.0, 15 app test files | **128 passed, 0 failed, 0 skipped** in 96.7 s | Includes real loopback Supabase and Edge tests, React component harnesses and deterministic unit tests. |
| Supabase CLI 3.6.0 on 127.0.0.1 port 54322 | **201/201** in all eight SQL suites | Foundation, two-account isolation, integrity, grants, indexes, billing, cascades, quotas, conversations and tool access. |
| Separate populated upgrade and concurrency test | **1/1 passed** in 15.6 s | Scratch database replay and in-flight registration checks. No migration was applied to an existing environment. |
| Local migration list, schema lint and advisors | **13/13** versions matched local history. Lint and warning-level advisors returned no findings. | Applies to the local target only. These diagnostics do not exhaustively prove security. |
| TypeScript, Expo lint, Edge Function ESLint | **All exited 0** | Static checks on the current tree. |
| Expo Doctor 1.21.9, SDK 58 | **20/20** checks passed | Config, dependencies, React Native directory, Metro and tooling checks. |
| Expo install compatibility check and npm dependency listing | **Both exited 0** | Installed versions met Expo checks. Separate advisory results follow. |
| npm lockfile audit, full and omitting dev dependencies | **Both exited 1** | Each reported the same six moderate affected packages. Zero high or critical reported. N8 |
| iOS release-mode export | **Passed** | 1,958 modules, 5,435,881-byte Hermes bundle. |
| Android release-mode export | **Passed** | 2,057 modules, 5,653,565-byte Hermes bundle. |
| Native build, signing, store upload, installation, upgrade and device operation | **Open** | No IPA or AAB was built or submitted. Bundle size is not download size or a performance score. |

### Workflow evidence

| Workflow | Evidence and outcome |
| --- | --- |
| Registration through first invoice | **Run** – [first workspace](../tests/first-workspace.test.mjs) exercised setup resume, linked work and retained preferences. A generated one-use confirmation provisioned a single workspace and rejected replay. Normal local signup auto-confirms. |
| Recovery and session | **Run** – [callback parsing](../tests/auth-callback.test.mjs) and [auth lifecycle](../tests/auth-flow.test.mjs) cover errors, deduplication, warm/cold delivery and session races with doubles. The local recovery test manually uses the returned session. **Probe** – a fresh PKCE client received a valid code through a manually intercepted local redirect, emitted PASSWORD_RECOVERY and signed in with the new password. The actual return URL failed, as described in D3. |
| Synced records | **Run** – [clients](../tests/clients.test.mjs), [projects](../tests/projects.test.mjs) and [children](../tests/project-children.test.mjs) exercised imports, link resolution, session changes, task toggles, deletion, milestone edits and interrupted checkpoints. **Probe** – 501 synthetic clients loaded with 501 distinct IDs across the 250-row page boundary in about 210 ms on localhost. A single observation cannot predict mobile latency. |
| Invoice, expense and dashboard | **Run** – [invoices](../tests/invoices.test.mjs), [expenses](../tests/expenses.test.mjs), [ledger](../tests/ledger.test.mjs) and [consistency](../tests/consistency.test.mjs) covered decimal rounding, separate currencies, paid dates, rollback, lost replies, retained billing copies, exclusions, partial fetches and drill-downs. **Probes** found independent stale-write, chronology, large-number and timezone issues. |
| Workspace switching, failures and navigation | **Run** – delayed responses, two owners, demo isolation, failed saves, pending drafts, tab selection, Android back logic, keyboard and contrast assertions. [Navigation tests](../tests/navigation.test.mjs) simulate events. Device gestures are open. |
| Assistant | **Run** – [local Edge](../tests/ai-local.test.mjs), [assistant harness](../tests/ai.test.mjs) and [intelligence](../tests/intelligence.test.mjs) cover Auth, unauthorized reads, account changes, quota races, direct reports, failures, history, structured output, input validation, stored instruction-like data and bounded follow-ups. Mock results make no claim about real model quality. |

### Reproduction

From the project root in PowerShell, use the existing local Docker stack with local functions running. The app test harness checks Docker and calls loopback. Keep the SQL suites separate from the app run. The following commands reproduce the core checks. The export uses a new temporary directory to preserve existing artifacts.

```powershell
$env:FRELIO_LOCAL_ANON_KEY = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
if (-not $env:FRELIO_LOCAL_ANON_KEY) { throw 'Local stack unavailable' }
$env:FRELIO_TEST_AI = '1'
node --test --test-concurrency=2 tests/*.test.mjs
$suites = Get-ChildItem supabase/tests -Filter '*.sql' | ForEach-Object { $_.FullName }
npx.cmd supabase@3.6.0 test db @suites
node --test supabase/tests/upgrade-concurrency.test.mjs
npx.cmd supabase@3.6.0 migration list
npx.cmd supabase@3.6.0 db lint --schema public,private --fail-on warning
npx.cmd supabase@3.6.0 db advisors --level warn
npx.cmd tsc --noEmit
npx.cmd expo lint
node node_modules/eslint/bin/eslint.js supabase/functions --no-cache
npx.cmd expo-doctor --verbose
npx.cmd expo install --check
npm.cmd ls --depth=0
npm.cmd audit --json --package-lock-only
npm.cmd audit --json --package-lock-only --omit=dev
$out = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
npx.cmd expo export --platform ios --platform android --max-workers 2 --output-dir $out
```

## 4. Blockers and major findings

**P0** blocks external use with real data. **P1** requires resolution before inviting users, including an explicit scope decision where stated. **P2** is non-blocking within the proposed limited scope. **P3** is optional. Severity reflects impact on this launch and is separate from npm advisory ratings. Open gates identify missing evidence, not observed failures of a hosted system.

### P0 · Critical

**B1 — The privacy and terms screens materially misdescribe storage.** **Source.** [Settings, lines 14–55](../src/app/settings/%5Bsection%5D.tsx) promises a future policy and describes a local workspace. [Profile, lines 85–111](../src/app/more.tsx) correctly states that personal records sync and are cached. The app collects contact and billing details of clients who may never install it. No published policy or settled terms were established from this checkout. Real freelancers could enter third-party information under the wrong understanding.

**Exit test.** Give testers an accessible, published privacy notice before data entry and from Settings. Cover personal and demo storage, invoice snapshots, recipients, hosting, retention, account and cache erasure, support, and any assistant processing actually enabled. Align the beta terms, store declarations and screens. Have the responsible privacy or legal owner review them for the launch markets. This is an engineering assessment, not a jurisdiction-specific legal opinion.

**B2 — No end-user account deletion path.** **Source + Run.** [Account actions, lines 122–141](../src/app/more.tsx) offer sign-out. No deletion request screen, handler or verified web request path was found. Admin-side Auth cascades passed in [suite 004](../supabase/tests/004_billing_and_auth_cascade.sql) and the AI tests. Administrative cascade coverage does not allow a user to initiate deletion. Deleting one conversation or client is a different operation.

**Exit test.** From a signed build, initiate and confirm deletion for a synthetic user. Check session invalidation, personal rows, cached records, assistant history and remaining billing or backup data against the disclosed retention policy. Verify the second account survives. Also test the public deletion request path without the app installed. See platform requirements in section 9.

### P1 · Resolve before invitation

**D1 — Release environment, signing and build provenance remain unverified.** **Source + Run + Open.** [app.json](../app.json) sets `com.lionzo07.Frelio` for Android and an iOS icon, without an iOS bundle identifier. No `eas.json` is present. The locally generated, Git-ignored `android/app/build.gradle:110–115` uses debug signing for its release variant. This observation does not establish how a future managed build will be signed. Both exported bundles resolve the ignored local environment's hosted Supabase URL and publishable key. Its purpose, schema parity, backups, Auth settings and beta isolation are unknown. The [local launcher](../scripts/start-local.ps1) overrides environment values only for its own Expo process. A standard export does not inherit that safety boundary.

**Exit test.** Identify the approved beta backend and verify migrations, Auth, RLS, mail, TLS, retention and restore using synthetic accounts. Pin a reproducible release source including reviewed untracked files, confirm app IDs, signing and version progression, and install both signed artifacts from their intended channels. Verify the endpoint from each installed build. Do not promote a local debug-signed artifact.

**D2 — Stale edits silently revert newer expenses and client data.** **Probe, reproduced twice.** [Expense writer, lines 35–60](../src/services/expenses.ts) and [client writer, lines 66–91](../src/services/clients.ts) target a row by workspace and identifier. Neither update compares the version originally read. Checking the value returned after a write cannot detect an earlier overwritten change.

1. Sign into two independent sessions for the same synthetic owner. Create a ZAR 50 office expense. Load the original in both React workspace harnesses.
2. In A change the amount to ZAR 75. Read it back from local Postgres. In B rename only the stale ZAR 50 copy and save.
3. Both operations reported success. The final persisted value was **ZAR 50**. In the client service a stale company edit similarly erased a newer phone number. Both tests stayed within one account.

**Exit test.** A stale writer must receive a conflict or a safe merge that preserves the 75 amount and phone number. Cover stale deletion, refresh and retry. Reuse the project version check or invoice compare-and-save pattern where appropriate. Check other whole-record writes, including profile sections.

**D3 — The tested reset email cannot return to the phone.** **Probe + Open.** The local [Auth configuration, lines 189–193 and 261](../supabase/config.jsonc) auto-confirms email and allows loopback redirects. A local Mailpit recovery message requested with `frelio://auth/callback` used a loopback verification endpoint and fell back to `http://127.0.0.1:3000`. The existing Expo-style recovery test also logged that destination. The additional PKCE probe intercepted the redirect locally, completed the exchange, changed the password and signed back in. A phone cannot complete that manual handoff automatically. This establishes a local configuration gap. Hosted mail behavior remains unknown.

**Exit test.** On the approved test backend verify delivery to non-team addresses, expected confirmation policy, exact callback allowlist, externally reachable HTTPS mail links, expiry, resend, cold/warm return and password reset in each signed app. Confirm rate limits and sender setup. Supabase documents [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls) and [restrictions of default mail delivery](https://supabase.com/docs/guides/auth/auth-smtp).

**D4 — Social login and iOS login policy remain unresolved if Google is offered.** **Source + Run + Open.** The live local Auth settings returned email enabled and Google, Apple and GitHub disabled. [SocialLogin, lines 22–31 and 64–90](../src/components/auth/SocialLogin.tsx) hides disabled providers and silently falls back to email on lookup failure. The Google button and logo are still present in code. Neither Google credentials nor provider behavior on the beta backend was tested.

**Exit test.** Decide whether beta authentication is email-only. Otherwise test every enabled provider, cancellation, duplicate email, existing account linking, restart and return to the intended account on both platforms. Review Apple's equivalent-login criteria and exceptions in section 9. This finding can close with a verified email-only beta and matching communications.

**D5 — A paid receipt can be rewritten without a correction trail.** **Source + Probe.** [Invoice actions, lines 49–55 and 126–142](../src/app/invoice/%5Bid%5D.tsx) prevent marking a future issue paid, yet Edit remains available after payment. [Invoice form, lines 91–120](../src/components/forms/InvoiceForm.tsx) preserves the old payment date. [Service validation, lines 22–35](../src/services/invoices.ts) and the database accept the resulting document. Using the app's invoice service, a paid 100 ZAR invoice issued 1 January and paid 2 January was edited to an issue date of 20 January and a rate of 200. The stored invoice remained Paid on 2 January with the new rate. The receipt amount in historical summaries can therefore change. The danger is silent revision, even if prepayments are eventually supported.

**Exit test.** Define a paid-document correction policy and allowed chronology. Verify that changes to financial fields, date, status or currency require an intentional, traceable correction or are blocked consistently by app and backend. A payment entered by mistake must have a documented recovery path.

**D6 — Sensitive local retention and backup behavior need a security decision.** **Source + Open.** [Supabase client, lines 1 and 24–36](../src/config/supabase.ts) persists sessions through SQLite-backed localStorage. [Workspace, lines 128–151 and 326–340](../src/services/workspace.tsx) intentionally retains a per-user AsyncStorage partition through sign-out and serializes the workspace, including client and invoice details. [AUTH_SETUP.md](../AUTH_SETUP.md) incorrectly says the previous partition is removed. The ignored Android manifest has `allowBackup=true`. No app-level encryption or explicit backup exclusions for these stores were established. This is a device-retention risk. Cross-account reads through the tested UI and RLS were blocked.

**Exit test.** Document which records may remain after logout and account deletion. Verify OS-protected credential storage, appropriate treatment of sensitive offline data, backup and restore rules on the final artifacts, and safe handling of unsynced work. Test shared devices, offline sign-out and reinstall. See [React Native security guidance](https://reactnative.dev/docs/security) and [Android backup behavior](https://developer.android.com/identity/data/autobackup).

**D7 — No signed-device acceptance evidence.** **Open.** Harnesses cover application logic with substitutes for navigation, native controls and storage. Expo Doctor and Hermes exports do not exercise entitlements, actual link routing, rendering, keyboard behavior or native memory. Pass the physical matrix in section 7 and retain build-specific results.

**D8 — A corrupt workspace cache can strand a signed-in user.** **Probe + Source.** In the existing React provider harness put malformed JSON in a synthetic user's in-memory workspace partition. Both initial load and Retry returned `ready=false`, `loadError=true`. [Workspace hydration](../src/services/workspace.tsx) repeats the same parse. [Root layout, lines 68–93](../src/app/_layout.tsx) offers Retry on that screen with no sign-out or repair option. This is a simulated damaged-cache case, not evidence of spontaneous corruption on a phone.

**Exit test.** Demonstrate a recoverable path for malformed or obsolete local data and a transient read error. Preserve unsynced and demo records where possible. Verify a different account can sign in without clearing the entire installation.

**D9 — The central AI tab is unavailable in the release build.** **Source + Run.** [AI enablement, lines 7–22](../src/services/ai.ts) requires development mode and a local endpoint. The [assistant tab, lines 309–325](../src/app/%28tabs%29/assistant.tsx) displays a development-only message otherwise. [Profile, lines 117–120](../src/app/more.tsx) still directs users to allowance controls. Both Hermes outputs include the unavailable text. The [Edge runtime guard](../supabase/functions/assistant/handler.ts) rejects remote deployments. This is deliberate cost and security protection.

**Exit test.** Either exclude AI from the advertised beta, remove contradictory tester instructions and verify a coherent unavailable state, or defer this scope until an approved beta-safe service is tested. Do not bypass the local guard to get a demo working.

**D10 — Feedback and incident handling are unproven.** **Source + Open.** Help contains static instructions. No visible support contact, monitored intake, crash reporting integration or release rollback drill was demonstrated. External operations may exist beyond the repository. Before inviting users, verify one monitored route, assign a triage owner and a stop-distribution owner, test reporting and response, and demonstrate recovery with synthetic data.

## 5. Security, database and financial evidence

### Verified locally

- Catalog inspection found RLS enabled on **11/11 public tables and 6/6 private tables**, 38 public policies and a security-invoker `invoice_documents` view. Tests exercised two distinct owners, parent ownership, invalid reparenting, unauthorized writes, retained billing snapshots, atomic invoice rollback and deletion cascades. No cross-account disclosure was observed in those paths. See the [SQL suite inventory](../supabase/tests/README.md).
- Initial and final aggregate counts matched across all checked tables. There were 4 Auth users, 4 workspaces, 2 clients, 2 projects, 0 tasks, 0 milestones, 3 invoices, 2 expenses, 2 AI usage records and 4 AI messages. Counts alone cannot establish record-by-record identity. The [fixture harness](../tests/workspace-harness.mjs) binds cleanup to synthetic UUID and email. SQL fixtures run transactionally. The upgrade test uses a separate local database.
- [Auth storage](../src/config/supabase.ts) enables persistence and PKCE. [Session handling](../src/services/auth.tsx) protects startup against late reads and starts or stops refresh with AppState. [Root guards](../src/app/_layout.tsx) require an authenticated session for workspace routes. Client, project and financial loading states are scoped to the current owner. Email verification, reset links and login on an actual installed app remain open.
- The ignored `.env` contains the URL and a publishable client key. The checkout tracks `.env.example`. A path-history check found no commits for the root `.env` in available refs. A pattern scan over 172 non-image/font working-tree files and inspection of both exported bundles found no confirmed private key, service-role JWT or embedded privileged credential. A raw byte match for a Supabase secret prefix was checked with the Hermes disassembler. It was a prefix literal used in the Supabase client library, with no full matching secret in either string table. [Publishable client keys](https://supabase.com/docs/guides/api/api-keys) are intended to be visible. Access still depends on RLS and server authorization. This was not a forensic scan of every Git object, build secret, remote log or native dependency.
- Nine local AI integration tests ran. The [Edge handler](../supabase/functions/assistant/handler.ts) verifies Auth before server RPCs. SQL checks owner, conversation, pending reservation and tool entitlement. Allowances are provisionally 5, 50 and 150 successful chats per UTC month. The local tests cover concurrent use, expiry, denial, message isolation and direct reads without monthly charges. The [intelligence registry](../supabase/functions/assistant/intelligence/registry.ts) bounds reports, and [the migration](../supabase/migrations/20261221012518_workspace_intelligence.sql) rejects oversized source groups. The direct read limiter is worker-local, so its behavior across multiple workers or restarts is unverified. Treat distributed throttling and remote provider evaluation as prerequisites for expanding D9.
- The [ledger](../src/services/ledger.ts) rounds each line, applies a rounded discount, then tax, and groups recorded receipts using payment dates. [Home](../src/app/%28tabs%29/index.tsx) counts Active projects, distinct clients linked to those projects, and Sent balances in the profile currency. [Finances](../src/app/%28tabs%29/finances.tsx) shows paid income less recorded expenses, separates other currencies, and suppresses unavailable metrics during partial loads. This is a cash-tracking estimate. It does not establish accounting profit or tax compliance.

### Residual security risk

**P2 · N8 — Six moderate npm findings.** Both audits reported the same dependency paths. These are six affected package entries and five underlying advisories. They should not be added together as twelve separate defects.

| Locked path | Primary advisory evidence | Assessment |
| --- | --- | --- |
| expo 58.1.4 → @expo/fingerprint 0.22.0 → minimatch 10.2.6 | [Glob processing](https://github.com/advisories/GHSA-g3hv-75wg-m249), [escape matching](https://github.com/advisories/GHSA-c859-jr93-m5j4) | Primarily tooling exposure in this path. No user-controlled glob input was established. |
| react-native-svg 15.16.0 → css-select 5.2.2 → css-what 6.2.2 | [Selector handling](https://github.com/advisories/GHSA-4x64-245j-54h4), [parser depth](https://github.com/advisories/GHSA-2xp8-p559-r942), [serialization depth](https://github.com/advisories/GHSA-9j36-46c5-8qff) | No untrusted SVG/CSS import path was found in app source. Reassess if that changes. |

Review compatible upstream patches, rerun the lockfile audit and verify the exports. npm suggested major downgrades for the two parent packages. No forced fix or dependency change was applied. The npm scan does not cover Gradle, CocoaPods, the OS or all infrastructure images.

## 6. Missing functionality and non-blocking findings

| ID | Severity | Evidence, user impact and recommendation |
| --- | --- | --- |
| N1 | P2 | **Source.** [Invoice detail](../src/app/invoice/%5Bid%5D.tsx) creates and displays internal invoice records. Mark as sent changes status without delivering mail. No PDF/share action, partial-payment ledger, live collection or payment-date selector was found. Mark as paid records today. Explain this to testers. If client-ready delivery or backdated receipts are promised, reconsider scope before invitations. |
| N2 | P2 | **Source.** [Project form](../src/components/forms/ProjectForm.tsx) edits milestone names one per line. [Detail](../src/app/project/%5Bid%5D.tsx) lists them without completion or due-date controls. Existing metadata is preserved in tests, but the user cannot maintain those signals through this UI. Project completion marks all tasks done. Confirm this behavior is expected. Reminder preferences explicitly do not send alerts. |
| N3 | P2 | **Probe.** Very large accepted invoice inputs can lose cents before the final safety check. See the numerical reproduction below. Define tighter economic bounds or require exact intermediates before supporting high-value invoices. |
| N4 | P2 | **Source + Open.** Main lists use [FlatList](../src/components/ui/primitives.tsx). Project details map all children. [Workspace persistence](../src/services/workspace.tsx) rewrites the whole JSON partition through a save queue, and client → project → financial reads have sequential dependencies. Profile large records, repeat refresh, slow storage and long sessions. No leak or crash rate has been measured. |
| N5 | P2 | **Probe + Source.** The ledger uses the device calendar while AI uses Africa/Johannesburg. At 23:30 UTC on 28 February 2026 a single payment of ZAR 100 dated 28 February produced 100 for the New York device month and 0 for the Johannesburg month. The [chart](../src/components/dashboard/RevenueChart.tsx) memoizes by records, currency and period without a date dependency. Define the reporting calendar and test midnight, travel and resume. No stale native chart was observed directly. |
| N6 | P2 | **Source + Open.** Tab and checkbox roles, field labels, alert states, reduced motion and selected contrast pairs are covered. [Navigation labels](../src/components/navigation/WorkspaceNav.tsx) are single-line with shrinking text. Clipping, focus order, glass contrast over live content and large text remain device risks. Escalate any inaccessible essential action. |
| N7 | P2 | **Run.** The pre-existing local Vector logging container repeatedly restarted. Database, gateway, Auth and Edge checks remained operational. This limits centralized local diagnostics. Verify release incident visibility separately. |
| N9 | P3 | **Source.** The existing authentication setup notes describe the wrong cache cleanup behavior and give a machine-specific callback example. Refresh the runbook with environment-specific URLs and actual sign-out semantics. |
| N10 | P3 | **Source.** No checked-in release verification workflow was found in the checkout. Automating the existing suites and keeping redacted artifact identifiers would make approval evidence easier to repeat. |

### Precision reproduction for N3

An independent integer arithmetic probe compared [ledger lines 35–56](../src/services/ledger.ts) with per-line, discount and tax rounding in cents. With a deterministic seed of 1982, 20,000 cases with quantities through 1,000 and unit rates under 100,000 had **zero differences**. A further 20,000 with the same quantity bound and rates through the hundreds of millions produced **27 differences**. These are synthetic boundary cases, not an estimate of the typical error rate.

One line with quantity **854.092**, rate **432,629,593.75**, discount **3.68%** and tax **77.25%** produced **630,846,351,288.80** in the app and **630,846,351,288.82** using independent integer cents and PostgreSQL numeric arithmetic. Both inputs fit [the form parser](../src/components/forms/FormLayout.tsx). The intermediate products exceed exact integer precision even though final cents fit. To verify the reference value on an isolated database, use this read-only expression.

```sql
with line as (
  select round(854.092 * 432629593.75, 2) as subtotal
), discounted as (
  select subtotal - round(subtotal * 3.68 / 100, 2) as base from line
)
select base + round(base * 77.25 / 100, 2) as total from discounted;
```

## 7. Physical-device acceptance matrix

**Every row is open.** Use a small-screen iPhone, a current iPhone, a lower-memory Android phone and a current Android phone where available. Cover the oldest OS versions in the chosen support range. Test the same signed build intended for distribution with synthetic accounts A and B. Record build ID, OS, model, endpoint label, network conditions, result, sanitized evidence and issue ID. These are proposed release checks, not completed work.

| Scenario | Required evidence on iOS and Android |
| --- | --- |
| Install, update and resume | Clean install from intended channel, update over prior test build, cold/warm launch, interrupted update and force-stop. Verify correct project, settings, local draft behavior and no crash loop. |
| Auth and links | New email, confirmation, resend, duplicate, expired and reused link, reset with app open and closed, wrong password, session expiry and offline sign-out. Verify the link returns to the expected app and user. Test OAuth only for enabled providers. |
| First workspace | Empty account, skip/setup/resume, Personal versus Demo, display name and currency, first client → project → task → milestone → invoice. Confirm demo edits stay local. |
| Isolation | Start refresh/save in A, switch to B, inspect back stack, recents preview, notifications, search, deep links and cold restart. Verify no A records in B. Repeat with no network and after deletion. |
| Concurrent writes | Repeat D2 on two phones. Edit or delete a stale record and require visible conflict handling. Reopen from a fresh session to verify the server result. |
| Financial controls | Compare a fixture ledger with invoice detail, Home and Finances. Include fractional lines, discounts, taxes, multiple currencies, due today, past due, paid, draft, issue-date edits, client deletion, empty periods, month rollover and timezone changes. Verify D5 corrections. |
| Connectivity and storage | Airplane mode before load, mid-write timeout, lost response, partial financial fetch, restore network, retry, rapid double taps, low storage and damaged test cache. Require truthful loading/error states and no duplicate writes or false totals. |
| Navigation and accessibility | Traverse Home, Clients, AI, Projects, Finances, Profile and nested forms. Test swipe and Android system back, keyboard, safe areas, large text, VoiceOver/TalkBack, dark/light, reduced motion/transparency, contrast and focus after modal dismissal. |
| Assistant scope | Verify the agreed external state and plan wording. If later included, test history, expiry, quota, privacy, denied accounts, account switches and no duplicate charge on a status retry against the approved service. |
| Stability | Capture cold start, time to usable workspace, frame stalls, peak and steady-state memory with native profiling tools. Repeat navigation, edits, background/resume and large lists for 30 minutes. Investigate crashes, sustained growth, freezes and Android ANRs. |
| Privacy and operations | Open the public policy before entry, initiate deletion, verify retained copies against policy, send a redacted test report, confirm a reply and rehearse stopping distribution. |

## 8. Recommended remediation plan

No remediation has been implemented. Suggested order and acceptance evidence follow.

1. **Product and privacy owner** – Decide beta scope, whether any real client data is permitted, supported login methods, AI availability and the permitted use of invoice records. Close B1 and B2 with an accurate notice, terms, deletion flow and a verified retention record.
2. **Data and mobile engineering** – Reproduce D2 and D5 as permanent regressions before changing behavior. Agree conflict and correction semantics. Verify both against local Postgres, a second session and dashboard totals. Resolve D6 and D8 without discarding unsynced work.
3. **Release and identity owner** – Establish the approved backend, reproducible build input and signing controls. Validate email delivery, exact callbacks, provider policy and end-to-end account access. Settle D1, D3, D4 and D9. Reassess N8 against the exact release lockfile.
4. **QA and support owner** – Run the signed-device matrix, record evidence for D7 and D10, rehearse incident response, and compare release behavior against this baseline. Assign owners and documented acceptance for remaining P2 items.
5. **Go/no-go review** – Require all P0 and P1 items closed for the agreed scope. Rerun app, database, upgrade, lint, diagnostics and export checks on the exact candidate. Start with a small invited cohort using synthetic data. Increase access only after a review of support incidents, authentication failures, financial consistency and privacy controls.

## 9. External distribution and feedback requirements

Platform requirements below were checked against the linked official guidance. Developer memberships, accepted agreements, account-specific requirements, reviewer access and store configuration remain unverified.

### iOS · TestFlight external group

- Confirm Apple Developer membership and App Store Connect access, a unique bundle identifier, registered app, signing, provisioning, version/build number, review details and applicable export compliance. Use a signed distribution build with the correct beta environment. See [Expo iOS submission setup](https://docs.expo.dev/submit/ios/).
- Create the internal group required before an external group. Supply test description, what to test, feedback email, review contact, working synthetic credentials and instructions. Submit an eligible build for TestFlight App Review. The first external build requires review. See [Apple external testing](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/) and [test information](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/).
- Review [Apple guidelines 2.2, 4.8 and 5.1.1](https://developer.apple.com/app-store/review/guidelines/). TestFlight submissions should comply with the review guidelines. Supply an accessible privacy policy in the app and metadata, accurate disclosures and an [in-app way to initiate deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/). If Google authenticates the primary account, assess exceptions or offer an equivalent qualifying login with the required privacy protections. Sign in with Apple is one possible choice. Do not assume email/password alone satisfies that condition.

### Android · Google Play closed track

- Confirm Play Console access, app ID ownership, release signing and upload key custody, a new version code and current target API requirements in the console. Upload an approved signed Android App Bundle. Review permissions and backup rules in the merged release manifest. See [Android signing](https://developer.android.com/studio/publish/app-signing) and [Expo Android submission](https://docs.expo.dev/submit/android/).
- Complete applicable Play declarations, listing, content rating, app access instructions and synthetic reviewer credentials. The [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) applies to closed testing. Provide a privacy policy and both the in-app deletion route and [external deletion request resource](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en).
- Restrict access via a tester list or group, configure countries, publish to the intended track and validate the opt-in URL and feedback contact from an invited account. See [closed testing setup](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en). The [12 testers for 14 continuous days rule](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) concerns applying for production access for qualifying personal developer accounts created after 13 November 2023. It is not a universal prerequisite to begin a closed beta.

### Operating the cohort

- Give testers a brief scope statement, known limits, approved data rules, contact route and withdrawal/deletion instructions. Verify receipt through TestFlight feedback and the Play feedback channel. Keep sensitive reports private.
- Request build, device, OS, approximate time with timezone, steps, expected result, actual result and a redacted screenshot if useful. Exclude credentials, recovery links, real invoices, customer identifiers and conversation content.
- Assign a daily triage owner. Pause invitations for unauthorized data visibility, unexplained monetary changes, data loss, unrecoverable login or repeat startup crashes. Record how to disable a troubled build or halt testing, protect data and notify affected testers. Do not assume withdrawing a build removes cached data or reverses writes.

## 10. Final verdict

**NO-GO for external testing with real freelancers' data.** Two critical privacy blockers and ten major findings or release gates remain. D4 and D9 can be resolved through a narrower verified beta scope. Internal work with isolated synthetic data can continue. Reassess against the signed candidate after the exit checks above.

The report is the only intended repository addition. Before writing it, all 194 baseline file hashes matched the initial snapshot of existing tracked and non-ignored untracked files. No fixes have been applied. Remediation awaits approval.
