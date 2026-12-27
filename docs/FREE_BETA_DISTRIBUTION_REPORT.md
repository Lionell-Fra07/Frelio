# Frelio free beta distribution

27 December 2026 · Phase 03 · Founder validation only

| Decision | Verdict |
| --- | --- |
| Android internal validation | **GO for founder installation and device testing.** Signed artifact verified. Device acceptance pending. |
| Web internal validation | **GO for founder testing with synthetic data.** Mobile WebKit checks passed. Physical iPhone signup, automatic dashboard entry and navigation passed. Recovery and home-screen testing remain pending. |
| Android external beta | **HOLD.** No invitations or distribution. |
| Web external beta | **HOLD.** Keep enrollment restricted. |

## Scope and controls

This phase builds on the [hosted deployment](HOSTED_BETA_DEPLOYMENT_REPORT.md), [final verification](FINAL_BETA_VERIFICATION.md), [remediation tracker](PRE_BETA_REMEDIATION_TRACKER.md) and [release checklist](BETA_RELEASE_CHECKLIST.md). No production access, shared migration edits, store memberships, paid AI calls, purchases, tester invitations or external distribution. No Git push. See [iPhone acceptance](FR-BETA-001.md) for the subsequent physical test.

The founder approved beta Auth restrictions, test mail, function v2, the initial EAS build and two individual free retries, Netlify Free hosting, the exact HTTPS redirects and making the app shell public. Project `glrvpyvyiprhsfyhuhzh` was targeted explicitly from isolated Supabase CLI directories. The repository link and ignored dotenv still target the original project. Use the guarded profiles and never issue an implicit remote command.

## Android

The existing account owner controls [@lionzo07/Frelio](https://expo.dev/accounts/lionzo07/projects/Frelio). The Free plan initially reported 0/15 Android builds used in December. The dedicated `beta-apk` EAS profile requests an internal, release-mode APK with managed signing and remote versioning. The public client key is in EAS preview. The profile pins the beta URL, approved support inbox, assistant off and social sign-in off. No Expo Go, Metro server, payment flow or app-store registration is required for the standalone build.

| Version code | Evidence |
| --- | --- |
| 2 | [First attempt](https://expo.dev/accounts/lionzo07/projects/Frelio/builds/dc02f62f-430a-4a48-a430-f173ab94dff4) failed during JS bundling. My initial upload rules excluded a shared report module. Replaced broad exclusions and checked the EAS archive for both required shared files, app source, assets and absence of the private dotenv and CLI link. |
| 3 | [Retry](https://expo.dev/accounts/lionzo07/projects/Frelio/builds/951e7272-9c99-4976-88b4-bdf38a053294) passed bundling. Maven returned 429 resolving BlurView during an Expo Android incident. Existing surfaces only use blur on Apple or web. Excluded the unused Android dependency through [Expo autolinking](https://docs.expo.dev/modules/autolinking/) and added an Android-specific component. Resolution showed Android false and Apple true. The release bytecode contained the beta host and support address, with no production ref or ExpoBlurView. |
| 4 | [Install from the finished EAS build](https://expo.dev/accounts/lionzo07/projects/Frelio/builds/a3ebf52a-9baa-4e0f-b903-2ec0123052a0). Version 1.0.0, code 4. The direct APK download returned HTTP 200. An identical local file is saved as `Frelio-1.0.0-beta-4.apk` in the repository root, ignored by Git. The direct bearer-style link is shared privately with the founder to keep it out of public source history. |

Android Build Tools 36 verified APK Signature Scheme v2. The manifest identifies Frelio, `com.lionzo07.Frelio`, minimum API 24, target API 36, backup disabled and the browsable `frelio` scheme. The embedded 4,713,812-byte JS bundle includes the beta HTTPS origin, expected publishable key and support address. It had no match for the production ref, local Supabase loopback address, OpenAI endpoint or JWT pattern. This is a static check. EAS reported 2/15 Android builds used at the final check.

- APK size 114,974,343 bytes. SHA-256 `107570e5e225903f1adfba02eeffc20b449e28d7ec63345fa46534f3f4ed0fd3`
- Signing certificate SHA-256 `d5c472e764282d8c2706c9d2209b745b892220a8deb67825994e540053d4d1af`

The application ID and callback scheme match existing Frelio builds. Use a dedicated device or Android user profile. Do not uninstall a working development copy containing unsynced data to bypass a signing conflict. Keep the install URL private. After verifying the artifact, download it on Android, allow the browser or file manager to install this APK if prompted, install, revoke that permission and launch with Metro stopped. Stop on any unexpected identity or signing warning.

## Hosted authentication

- The [beta overlay](../supabase/beta/access.sql) is separate from the 14 shared migrations. It uses a private schema, RLS, a security-invoker function and read-only Auth access. The Before User Created hook is active. Both permanent founder addresses are listed. The temporary acceptance alias was removed. Unlisted signup returned 403. A public link gives no workspace access. Removing an entry prevents future signup and does not revoke an existing account. Revoke sessions and handle account closure separately. Restrict operator access to the list.
- Password confirmation is required, the minimum is eight characters and anonymous, phone and social sign-in are disabled. Existing Brevo SMTP uses port 587 and a Gmail sender. Observed Supabase limits were 30 Auth emails per hour and a one-minute per-address interval. The allowlist limits signup mail abuse. Recovery and resend still require rate-limit monitoring. Confirm sender verification, deliverability, tracking settings and Brevo plan ownership independently.
- Subjects were “Confirm your email address” and “Reset your password”. Supabase accepted both requests for the approved founder inbox. Auth recorded both send timestamps and no SMTP or send errors were found in the queried Auth log window. The connected Gmail account differed from the recipient. Provider acceptance, rendered message contents and delivery to the external inbox require independent confirmation. The test fixture was removed, invalidating those links. Never forward codes or links. Create a fresh founder account on the device under test.
- Exact destinations are `frelio://auth/callback` and `https://frelio-beta-951e.netlify.app/auth/callback`. Site URL is the [HTTPS fallback](https://frelio-beta-951e.netlify.app/auth/fallback). No LAN or wildcard redirects. [FR-BETA-001](FR-BETA-001.md) introduced single-use signup verification in the browser opening a new web confirmation email. Native confirmation and password recovery still use PKCE on the initiating installation or browser. No hosted copy of the development recovery template. The fallback ignores redirect parameters, removes the query and fragment, shows retry instructions and never exchanges credentials. The callback clears its location on handling. Avoid collecting query strings in logs. A PKCE code can reach the hosting layer before browser cleanup.

## Web and deletion

[Beta sign-in](https://frelio-beta-951e.netlify.app/sign-in) · [Help and fallback](https://frelio-beta-951e.netlify.app/help) · [Draft privacy notice](https://frelio-beta-951e.netlify.app/legal)

The founder authorized a public shell on the isolated Netlify Free site. Owner-only access had intercepted callbacks with a Netlify login redirect. Only this site was changed. No automatic Git deployments. The existing Expo Router app uses a single-page web export when `FRELIO_WEB_BETA=1` and the environment is preview. Reuse the APK public preview values with dotenv disabled. Export web only to an empty directory and run `node scripts/prepare-web-beta.mjs <export> <new-directory>`. Deploy only that staged directory after authorization. Never upload project sources or a combined Android and web export.

[Hosting rules](../hosting/netlify/_headers) set HTTPS transport protection, no-store, no-referrer, frame denial, restrictive script and connection policies and no indexing. Session and workspace adapters keep browser data in memory. Only PKCE state is eligible for temporary local storage with a one-hour read cutoff. Browser reload loses unsynced data and requires login. No financial service-worker cache, offline guarantees or installable PWA claim. An iPhone home-screen shortcut needs separate validation, particularly email links opening outside the originating storage context.

The deployed [delete-account v2](../supabase/functions/delete-account/handler.ts) retains gateway JWT checks, Auth user verification, owner match, non-anonymous access, explicit DELETE and recent password evidence. The exact Netlify origin is configured separately. Hosted OPTIONS returned 204 with the required headers, a lookalike returned 403 without access and unauthenticated POST returned 401. No-origin native calls retain the original checks. Automated tests cover wrong account, invalid confirmation, missing proof, hostile origins and preflight methods and headers.

## Automated evidence

| Scope | Result |
| --- | --- |
| Application | 149/149 local checks passed serially with Docker and the local mock assistant. One mock conversation test failed in a concurrent run during exports. The clean rerun skipped none. After the browser tab change all five navigation tests passed again. |
| PostgreSQL | 201/201 assertions passed on beta in eight rollback suites with the scoped Phase 02 test-role setup. The invitation overlay separately passed local rollback tests for case, missing email, unknown email and restricted permissions. |
| Deletion | All nine remediation checks passed with the Phase 02 beta harness, including the paid-invoice deletion and second-owner checks. Two additional CORS tests cover preflight and browser/native authorization. |
| Toolchain | TypeScript, Expo lint, Expo Doctor 20/20, Deno lint across 13 files and Deno typechecks of both entrypoints passed. Release Android and SPA exports succeeded. |
| Risk | Full and runtime-only npm lockfile audits both exited 1 with two high and five moderate package entries, zero critical. See the [original dependency analysis](FINAL_BETA_VERIFICATION.md). No forced downgrades. Obtain named risk acceptance or compatible fixes before distribution. |

Netlify deployment `6b3137c2560d0d7360f233a5` serves the web adjustment made after APK submission. WebKit touch testing exposed the dock's native gesture surface intercepting browser taps. Web now sends taps to the actual buttons while retaining native drag behavior. Tested the deployed sign-in, privacy, failed callback and malicious next-URL fallback in light and dark WebKit at 375 and 430 px. HTTPS checks found the private no-store and security headers. The restrictive policy blocked an inline script during automated page loads. No inline script exception was added.

At 390 px, preconfirmed synthetic logins on the live site opened clients, projects and finances. Populated runs displayed the expected client, project, task, milestone, invoice, expense and net 83.25 for two items at 50, 10% discount, 15% tax and 20.25 cost in USD. The support draft action rendered. Browser local storage contained zero keys during these checks. Account deletion returned HTTP 200 and the app returned to login. Final hosted counts were zero users, sessions, workspaces, invoices and expenses, with one founder allowlist entry. Automated WebKit does not establish iPhone acceptance, native mail handoff or full on-device CRUD.

## Acceptance and limitations

**Founder actions before any invitation.** Confirm external receipt and sender ownership, complete the device tests below, approve the operator and retention rules, replace the legal drafts, verify off-device deletion and monitored support, rehearse backups and incident response, and resolve or accept the dependency risk. Review every new allowlist entry individually. Do not use real client data. The APK itself and the public website are not enrollment controls.

**Withdrawal.** Stop adding addresses and pause the web site if needed. Block new enrollment while keeping the hook active. Review existing sessions separately. Installed APKs remain usable until server access is withdrawn. Restore a compatible known-good deploy only after retesting owner isolation and deletion. Never disable JWT verification to recover browser access.

Use the full [19-scenario matrix](PHYSICAL_DEVICE_TEST_MATRIX.md). Capture version, device, OS, outcome and redacted evidence for each run.

1. Install cleanly, verify branding and cold launch without Metro. Check the live beta target, unavailable AI and plans, and email-only access. Test both themes, large text, reduced motion, screen readers, small widths and keyboard navigation.
2. Use fictional records. Check wrong password, uninvited rejection, confirmation and recovery with fresh emails, warm and killed app, expired and reused links, wrong device, new password acceptance and old password rejection. Repeat in Safari and test a home-screen shortcut independently.
3. Create a client, project, tasks and milestones. Edit, reorder and reopen. Invoice two units at ZAR 50, deduct 10%, apply 15% tax and verify ZAR 103.50. Mark paid and check immutability. Deduct ZAR 20.25 expenses for ZAR 83.25 net. Keep USD separate. Confirm dashboard, deadlines and drill-downs.
4. Interrupt saves, retry, test conflicting edits on two devices, switch accounts with requests pending and check for stale data. Verify native backup, offline sign-out, storage recovery and reinstall behavior. Use a separately authorized second address before two-person tests.
5. Review a synthetic feedback draft with diagnostics off and on. Verify support delivery only with authorization. Delete the synthetic account after reauthentication, check the other account survives, then verify fresh launch, old sessions and interrupted cleanup.

The [Netlify Free plan](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) includes 300 credits per month, with 15 per published production deploy. [Netlify permits commercial projects](https://www.netlify.com/blog/introducing-netlify-free-plan/). Monitor shared usage and pause risk. Supabase Free has a 500 MB database limit per project. Keep encrypted off-site backups and rehearse complete recovery. See [Phase 02](HOSTED_BETA_DEPLOYMENT_REPORT.md) for constraints. Do not assume provider quotas guarantee availability.
