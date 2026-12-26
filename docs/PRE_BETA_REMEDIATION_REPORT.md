# Frelio pre-beta remediation report

22 December 2026 · Windows, local Docker, synthetic records · Branch `feature/authentication-clients-projects` · Base `c05f189508cbdae2207eebd33b86d99566444117`

## Executive decision

**CONDITIONAL GO for signed internal validation only. External invitations and real-user distribution remain prohibited.** The original NO-GO identified two P0, ten P1, eight P2 and two P3 findings. The app now has deletion and policy screens, server protections for paid records, stale-write checks, protected storage, cache recovery, release profiles and a feedback route. These changes have local evidence. Neither a legally approved notice nor a verified signed deployment exists in this review.

The release owner must first close the legal, hosting, deletion, signing, device, security review and operations gates below. A critical failure or inability to close a gate means the hold continues. No readiness percentage is inferred from passing tests.

- **4 resolved and verified within the examined scope** — D2, N3, N9, N10.
- **12 implemented with verification outstanding** — B1, B2, D1, D3, D4, D5, D6, D8, D9, D10, N4, N5.
- **1 blocked externally** — D7. Zero physical scenarios executed.
- **5 accepted engineering limitations** — N1, N2, N6, N7, N8. The release owner must review residual risk. This classification grants no external release approval.

The [original audit](PRE_BETA_READINESS_AUDIT.md) remains unchanged. The [tracker](PRE_BETA_REMEDIATION_TRACKER.md) records reproduction, root cause, evidence, status and open verification per finding. The final review rechecked the working tree, release guards, server authorization, artifacts, package paths and real test logs. This is a second engineering review of the same checkout, without independent human certification.

## Before and after

|Finding|Original behavior|Current evidence and exit condition|
|---|---|---|
|B1 · P0|Settings described a local-only service.|Public pre-login and settings drafts explain synced records, client snapshots, device caches, processors, assistant, rights, backups and termination. Publish approved documents and reconcile them with actual operations.|
|B2 · P0|Only administrators could remove accounts.|Profile deletion now requires an exact confirmation and a password. Real local Auth and Edge tests proved rejection and isolated deletion. Prove device cleanup, off-device requests and the approved retention outcome.|
|D1 · P1|No EAS profiles or iOS ID, default hosted settings reached release bundles.|Four profiles, release validation and synthetic bytecode inspection. Verify host ownership, parity, restore, app IDs and signing.|
|D2 · P1|A stale rename reset ZAR 75 to 50 and a stale company edit erased a phone number.|Both values survived. Stale edits, deletes and profile writes returned conflicts. Refresh and a deliberate retry succeeded. Repeat with two phones.|
|D3 · P1|Recovery fell back to computer loopback.|Checked-in Auth configuration and local template support the app. Isolated GoTrue rendered the native link and returned the expected scheme. Existing running stack still needs reload. Prove hosted PKCE links.|
|D4 · P1|Social choices followed backend settings alone.|Email-only release. Social buttons require explicit development opt-in, non-Expo-Go callback and enabled server provider. Approve scope and verify actual binary.|
|D5 · P1|A paid invoice could change issue date, total and items.|Paid personal edits and deletes blocked in UI, service and PostgreSQL. Direct row and line mutations failed. Establish correction ownership and verify signed UI.|
|D6 · P1|Plain session and business cache retained on native storage.|Device keys, encrypted values, owner binding, scoped cleanup and Android backup opt-out. Test upgrade, key loss, offline logout, restored backups and reinstall.|
|D7 · P1|No signed acceptance run.|[19 scenarios per platform](PHYSICAL_DEVICE_TEST_MATRIX.md) prepared. All 38 results remain pending.|
|D8 · P1|Retry repeatedly parsed the same broken partition.|Retry, sign-out and explicit backup before reopening. Tests cover malformed records, unsupported versions, existing backups, transient storage failure and a different account. Exercise on real low-storage devices.|
|D9 · P1|Disabled assistant paired with instructions to use plans.|Release screen explains availability, other tabs remain usable, plan guidance conditional. Confirm approved listing and release behavior on-device.|
|D10 · P1|Help was static.|Private mail draft and copy fallback with optional context, incident and rollback steps. Confirm receipt, triage and withdrawal in an authorized rehearsal.|
|N1 · P2|Status recording only.|Scope disclosed. No PDF, invoice dispatch, partial payments, automated credit notes or payment processing.|
|N2 · P2|Text milestones and local notification preferences.|Retained and disclosed. No scheduling or alerts promised.|
|N3 · P2|Large multiplication could lose cents.|Integer intermediates reproduce 630,846,351,288.82. Unrepresentable sums surface a range warning.|
|N4 · P2|Whole-partition writes and potentially large detail screens.|Queued redundant writes coalesce. Full snapshots, list pagination and large detail trees still require profiling.|
|N5 · P2|Device and assistant months could differ.|Johannesburg business dates and periodic refresh. New York, Johannesburg and Sydney produced the same boundary result. Verify suspension and travel.|
|N6 · P2|Long navigation labels at extreme text sizes.|Labels, selection, contrast and reduced-motion checks passed. Single-line width and native reader behavior remain manual risks.|
|N7 · P2|Local Vector restarts.|Still observed. Core local tests ran successfully. Verify separate hosted observability and incident alerts.|
|N8 · P2|Six moderately affected packages.|Advisory data changed during the sprint. Both final audits flag 12 high and 5 moderate packages. See dependency assessment.|
|N9 · P3|Documentation claimed sign-out cleared prior caches.|[Auth runbook](../AUTH_SETUP.md) reflects retention, PKCE, local recovery and social restrictions.|
|N10 · P3|No checked-in repeatable release checks.|[Local test runner](../scripts/verify-beta-local.ps1) passed. Signing and release checks are documented. Hosted CI remains optional.|

## Implementation and security review

### Authentication, identity and privacy

- `src/app/legal.tsx`, `AuthShell`, `Policies`, `more.tsx` and `settings/[section].tsx` expose consistent drafts before and after authentication. The operator, applicable legal bases, lawful retention, cross-border arrangements and public contact are intentionally left for approval.
- `DeleteAccount.tsx` and `src/config/supabase.ts` check the current account, verify a password in a separate non-persisting client and recheck the active ID. `supabase/functions/delete-account` authenticates that bearer through Auth, rejects anonymous users and mismatched subjects, checks a password authentication method within 120 seconds and exact DELETE confirmation. Only the server uses admin authority, exclusively against the verified subject. Requests have timeouts. No arbitrary target ID or client-side service credential is accepted.
- On confirmed success the workspace queue drains and the matching active and recovery slots and device key are removed. The current session is signed out if it still belongs to the deleted identity. Cleanup can be retried. If a remote success response is lost, confirmation can be ambiguous. Verify account status with support before retrying. Offline devices, backups, prior logs and externally held records need separate handling. A short-lived signed token can outlive deletion. Verify access denial through ownership checks on the hosted project.
- `auth.tsx`, `auth-callback.ts`, `SocialLogin.tsx`, local Auth config and the recovery template narrow callback destinations, reject malformed or mixed credentials, deduplicate callbacks and honor PKCE recovery state. The installed release expects a same-install code exchange. The local development template is for Mailpit only. The isolated test used a separate loopback process with the configured redirect settings and HTTP-served template. The original service's implicit-flow regression still logged `127.0.0.1:3000`. A non-resetting local restart with retained volumes is needed to pick up the files. No hosted email delivery or OAuth provider was tested.

### Database and money

- The single new migration [20261221211000](../supabase/migrations/20261221211000_protect_paid_invoices.sql) was applied only to local Supabase. The 13 prior migrations remain intact. It adds invoker-security guards to invoices and items and updates the existing atomic save procedure. Current rows are preserved. No broadened RLS or anonymous grant. Parent erasure and legitimate unlinking remain possible. Inventory old inconsistent paid rows before any approved hosted migration.
- Draft and sent are editable business records. Settling an existing document locks the paid snapshot and lines. The server checks issue/payment chronology, current Johannesburg date and presence of lines. Historical paid imports stage a draft, restore the snapshot, add lines and seal in one transaction. Mistakes require a documented external reconciliation retaining the original. There is no automatic void, cancellation, installment or reversal ledger. Demo edits remain device-only.
- `clients.ts`, `expenses.ts` and `workspace.tsx` compare the original business values and use conditional writes against the observed database timestamp. Profile updates use a revision predicate and section-specific columns. Project and child writers retain prior-value checks and recovery checkpoints. Invoices compare the previous document under locks. Conflicts require reviewing fresh data. Local preferences remain per installation. Direct database clients must also respect revision predicates for ordinary editable rows.
- `ledger.ts`, Home, Finances, client detail and RevenueChart use cent sums and safe scaled multiplication for rates, discounts and tax. Currency buckets are separate. No currency conversion is inferred. Paid-on drives income, sent drives outstanding, expenses use their own dates. Empty, interrupted and mixed-currency reads have regression coverage. No accounting or tax certification.

### Local persistence and stability

The native adapter in `protected-storage.ts` uses Expo Crypto AES-GCM. Session values live in SQLite and workspace data in AsyncStorage, with short keys held in SecureStore. Payloads check the intended slot. Device-only keys and Android backup opt-out reduce exposure. Web storage is unchanged. Existing plaintext migrates as its account is opened and saved. Inactive legacy partitions and historical backups may still contain plaintext. Successful sign-out removes the active authentication session while protecting unsynced and demo work for the original account. Use private devices only.

`workspace-cache.ts` validates structures before publishing data. Recovery explicitly saves and verifies a separate owner-specific copy before reinitializing personal sync. A conflicting older copy or failed read stops replacement. No automatic merge from damaged data occurs. Recovery is not a guarantee of repair, particularly if the original key is lost. This beta has no automated recovery-copy importer. The app must stay installed while support investigates. Checkpoints serialize changes, obsolete pending saves can be skipped, and timers clean up. No claim about native memory use, cold-start performance or large workspace capacity is established.

### Assistant

The central tab remains. The development path retains the existing interface, deterministic mock and 26 read-only tools. Authentication, owner-scoped RPCs, input bounds, request IDs, persistence, failures, timeouts and scope changes were tested. Server limits remain configurable in `private.ai_limits` and `private.ai_access`, initially Free 5, Pro 50 and Premium 150 requests per month. Direct report throttling is local to a worker, currently 30 per minute per user. Chat reservations use durable database controls. Tests verify deterministic behavior and boundaries. They do not measure model quality or live-model prompt-injection resistance.

For this beta, leave the hosted assistant unavailable. The client flag can disable the local feature. A client variable cannot authorize hosted access. The backend rejects hosted execution and non-mock selection. The future provider factory in `assistant/providers.ts` is disconnected from the handler. The Responses request contract was tested with injected fixtures only.

**Future activation requires a separate decision.**

1. Approve a provider, data-processing terms, region, retention, redaction, model, monthly spend ceiling and emergency owner. Review what leaves Supabase and update notices.
2. Add distributed request controls, hard provider spending limits, monitoring and a server shutdown drill. Preserve owner checks, read-only tools, typed outputs, deadlines and replay protections.
3. In a dedicated server environment only, provision `OPENAI_API_KEY`, `OPENAI_MODEL` and an explicit `FRELIO_AI_PROVIDER=openai`. Keep `FRELIO_AI_DISABLED=true` until authorized. Never put private values in Expo configuration. Setting these variables alone cannot enable traffic.
4. Review and implement a separate hosted entry path for the prepared factory with a restricted server transport. Retain the current mock guard. Require a reviewed release-client authorization path. Test adversarial content, wrong-account follow-ups, partial outputs and provider failures offline. After explicit paid authorization, use a capped synthetic canary and verify shutdown before expanding.

## Verification record

|Check|Before|Final local evidence|
|---|---|---|
|App and integration tests|128/128|**144/144**, 0 skipped, including actual local Auth, PostgREST and Edge requests, React harnesses and fixtures|
|PostgreSQL assertions|201/201|**201/201** in 8 suites, including policies, two users, cascade, financial and assistant controls|
|Populated upgrade and in-flight registration|1/1|**1/1**, scratch database through all 14 migrations|
|Database lint and advisory checks|Local baseline|No warnings reported for checked schemas or local advisors|
|TypeScript, Expo lint, Edge ESLint|Passed|All exited 0. Edge runtime was also exercised locally|
|Expo Doctor and SDK dependencies|20/20|**20/20** and compatible versions. npm dependency tree valid|
|iOS and Android release-mode JavaScript|Passed|Both Hermes exports passed with synthetic preview settings. No native installation|
|Secret and artifact review|Local release inherited hosted public values|No recognized private credentials in scanned working-tree text or decoded Hermes outputs. Both binaries contain fixture values and AI-unavailable copy. Neither contains the local hosted URL or key|
|Dependency audit, full and omit-dev|6 moderate packages|Both exit 1 with 17 packages flagged. Assessment below|
|Physical and hosted acceptance|No proof|Pending. No signed artifacts, hosted operations, store review, inbox delivery or device measurements|

**Failures investigated.** Early validation refused older expenses without a category. The established Software import default is now preserved. One request hit a local Edge restart and passed on repeat. Lint flagged rendering from refs. Deletion now renders from owner-specific state and refresh handles rejection internally. The expanded 144-test run had three workspace readiness timeouts during a long slowdown affecting invoice and milestone checks. An isolated full rerun passed all 144 with unchanged timeouts and assertions, followed by SQL and upgrade checks. Treat timing sensitivity as a reason to monitor slower hardware. Node emitted module-format warnings. Local Docker Vector remains unreliable. Other local services recovered. The before/after aggregate counts matched across ten checked tables, including four users and four workspaces. Counts alone do not establish row equality.

**Additional probes.** The same synthetic February payment at 23:30 UTC on 28 February 2026 fell outside the March report in New York, Johannesburg and Sydney. Malformed cache and a transient read error exercised different paths. An occupied recovery slot survived. A second account opened without exposing the first. The mobile deletion service denied signed-out, switched and incorrect-password attempts before deleting only the confirmed test account. Native cryptography tests used a key-store double and Web Crypto. Device keychain integration remains open.

**Reproduce in an isolated checkout.** Use Node 24.18.0, npm 11.16.0, Expo 58.1.4, React Native 0.88.2, local Supabase CLI 3.6.0 and the checked-in lock. Use a local Docker context, local migrations and both functions served with normal authorization. Run tests separately from exports. The PowerShell runner reads the local anonymous key in-process and restores the calling environment.

```powershell
.\scripts\verify-beta-local.ps1 -SupabaseCli 'supabase'
npx.cmd tsc --noEmit
npx.cmd expo lint
node node_modules/eslint/bin/eslint.js supabase/functions --no-cache
npx.cmd expo-doctor --verbose
npx.cmd expo install --check
npm.cmd audit --package-lock-only
npm.cmd audit --package-lock-only --omit=dev
git diff --check
```

For offline release-mode export, open a fresh shell. The following values are test fixtures. Never use them for signing, live connectivity or uploading. The actual run used separate temporary directories for each export.

```powershell
$env:EXPO_NO_DOTENV = '1'
$env:EAS_BUILD_PROFILE = 'beta'
$env:EXPO_PUBLIC_APP_ENV = 'preview'
$env:FRELIO_APPROVED_HOST = 'fixtureproject000001.supabase.co'
$env:EXPO_PUBLIC_SUPABASE_URL = 'https://fixtureproject000001.supabase.co'
$env:EXPO_PUBLIC_SUPABASE_KEY = 'sb_publishable_fixture'
$env:EXPO_PUBLIC_SUPPORT_EMAIL = 'qa@example.invalid'
$env:EXPO_PUBLIC_DISABLE_ASSISTANT = 'true'
$env:EXPO_PUBLIC_DEV_SOCIAL_AUTH = 'false'
$out = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
npx.cmd expo export --platform ios --platform android --max-workers 2 --output-dir $out
```

|Local evidence|SHA-256|
|---|---|
|iOS Hermes, 5,501,943 bytes|`DAE4867F115ED9194E6A82FD741E6CE2E80EE0C05AE99C84473E1D45C341A997`|
|Android Hermes, 5,719,587 bytes|`01452113D5852BE4870A3F4D6BDC290E1E315C1803F5BC070354F63A8F172737`|
|Final non-Markdown source snapshot, 193 files|`9426a0ded250dac41926bd8d2879bcbcd47881c4f2ce96d4e1fe1c11cc3a48b2`|

The snapshot hashes sorted tracked and non-ignored untracked paths, each followed by a zero byte, lowercase SHA-256 of raw file contents and a newline. The final test helper changed after export. Mobile sources did not. Local version 1.0.0 and build numbers 1 are provisional. The iOS identifier was inferred from Android. Confirm ownership. No Android SDK was found on this machine and iOS compilation requires Apple tooling. The old ignored Gradle release uses debug signing. Do not distribute it. Expo-managed generation must reflect the new plugins and backup and permission settings. Inspect the signed manifests, splash, adaptive icons and test installation. The 1024-square iOS source icon had no transparent pixels.

## Dependency and security assessment

The later audit reported **12 high and 5 moderate affected packages, zero critical** in both dependency views. npm counts dependent packages, including Expo, under their highest severity. The original two moderate chains persist. No compatible same-major remediation was identified. No forced downgrade or risk-suppressing override was applied.

- **High chain** — [GHSA-rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp) lists plist versions below 5.0.1. npm traces this through plist, simple-plist, xcode, seven Expo tooling packages, expo and expo-splash-screen. Local inspection of plist 3.1.1 showed XML parsing via DOMParser and only parse/build exports. The advisory identifies a binary parser absent from this installation. simple-plist 1.3.1 dispatches binary input to bplist-parser and requires plist ^3.0.5. The specific reported failure path was not identified in the installed chain. This is a reachability assessment, not proof of safety. Restrict builds to trusted projects and inputs. Recheck upstream classifications and get security-owner review before signing.
- **Moderate chains** — [glob resource consumption](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4) affect minimatch 10.2.6 through Expo fingerprinting. [CSS delimiter handling](https://github.com/advisories/GHSA-4x64-245j-54h4), [nested parsing](https://github.com/advisories/GHSA-2xp8-p559-r942) and [serialization](https://github.com/advisories/GHSA-9j36-46c5-8qff) affect css-what 6.2.2 via css-select and react-native-svg. No user-controlled glob or raw SVG/CSS ingestion was identified. Keep inputs trusted. Revisit before adding imports or remote artwork. Patched ranges require newer major lines. npm proposed downgrading Expo to 52 or SVG to 10, incompatible with this SDK strategy.
- Re-run both audits immediately before signing. If a reachable high risk is identified, pause, patch or isolate it and rerun all gates. The limited secret scan excluded ignored files and Git history. It does not replace credential governance.

## Founder actions in order

1. **Privacy and business approval** — Name the operator, contact and support owners. Approve processor roles, region, transfers, rights, security obligations, retention, backup disposal, account termination, paid-record corrections and the intended jurisdictions. Reconcile immediate deletion with any applicable records duties before enabling it. Obtain legal review, including POPIA and GDPR where relevant. Publish approved pages and a working web deletion route. Replace draft copy. No compliance claim is made.
2. **Backend approval** — Select an isolated beta project. Authorize a separate reviewed deployment after backup and restore rehearsal. Set hosted email confirmation, SMTP, limits, native redirects, exact public configuration and server credentials. Verify migration parity, JWT validation, RLS and erasure with two synthetic users. Keep social login and paid AI disabled. Production remains a separate future approval and deployment.
3. **Scope and security approval** — Accept email-only beta, no live AI, no payment processing, Johannesburg reporting and the stated limitations. Review the audit chains, monitoring and service availability. Fix any newly confirmed material exposure before signing.
4. **Signing and acceptance** — Confirm app IDs and EAS ownership. Authorize costs separately. Verify version counters, signing, immutable source and target environment. Build an internal preview and store-signed beta using the [release checklist](BETA_RELEASE_CHECKLIST.md). Complete the [physical matrix](PHYSICAL_DEVICE_TEST_MATRIX.md) and attach sanitized evidence.
5. **Operations and distribution** — Prove the inbox, privacy request and incident paths. Rehearse withdrawal and recovery. Approve the [tester guide](BETA_TESTER_GUIDE.md) with real contacts and links. Obtain named QA and release approval before TestFlight or Play invitations.

No hosted database changes, paid requests, live processing, external messages, account creation on third-party services, signing, uploads, Git commits or pushes were performed. All changes remain local and unstaged.
