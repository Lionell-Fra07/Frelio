# Frelio final beta verification

**APPROVED FOR HOSTED BETA DEPLOYMENT PREPARATION.** The local technical checks passed. The dependency audit is still open. No beta-blocking input path was identified for the remaining advisories in this frozen scope. The GitHub push, deployment and invitations remain on hold.

Local verification on 23 and 26–27 December 2026, South Africa time. The review covers preparation for an isolated beta only. No release, hosted migration, service activation, purchase, external email or invitation was performed.

## Original findings

These are the IDs from the [readiness audit](PRE_BETA_READINESS_AUDIT.md), [remediation report](PRE_BETA_REMEDIATION_REPORT.md) and [tracker](PRE_BETA_REMEDIATION_TRACKER.md). A pass covers only the named local evidence. Remaining conditions block external use.

| Finding | Reproduction and result | Remaining gate |
| --- | --- | --- |
| B1 · P0 · Privacy and terms | Reviewed the pre-login legal page, Settings and Policies against synced records, local retention, feedback and mock processing. The local-only claim is gone. The drafts explicitly restrict testing to synthetic data. | **Open.** Approve the operator, terms, processing, transfers and retention. Publish accessible notices and verify links on hardware. |
| B2 · P0 · Account deletion | Reviewed the separate password client, account recheck and delete-account handler. Auth verifies the same bearer before the handler checks identity, role, password evidence within 120 seconds and confirmation. Only the verified ID reaches admin deletion. Local tests reject missing and stale proof, wrong owner (403) and wrong confirmation (400). Correct deletion with a paid invoice preserves the other user. SQL suite 004 checks cascades. | **Local authorization tested.** Verify signed-device erasure, interrupted requests, other sessions, external deletion channel, retained logs and backups. |
| D1 · P1 · Provenance | Inspected identifiers, preview and store profiles, HTTPS project and public key guards and negative configuration tests. Beta targets the preview environment. Exports use a fictitious host, placeholder public value and invalid-domain inbox. | **Open for release.** No approved hosted project, restore rehearsal, signed binary or store acceptance. |
| D2 · P1 · Stale writes | Reran the original two-session stale rename after an expense changed from ZAR 50 to 75. The stale save failed, 75 and the new client phone survived. Stale deletes and settings changes failed. Refresh and retry succeeded. Invoice contention, atomic rollback, retry and RLS also ran. | **Passed locally.** Repeat on two phones with network loss. |
| D3 · P1 · Recovery | Reproduced the previous fallback to 127.0.0.1:3000. After restart the unlisted Expo destination returned to the exact native route. A separate PKCE test used Mailpit and the verification endpoint, exchanged the code, checked user and recovery type, changed the password, rejected reuse and the old password, then accepted the new one. | **Local protocol passed.** Test hosted delivery, confirmation, expiry, replay, warm and killed app routing and the wrong device. No OS opened these test links. |
| D4 · P1 · Social login | Checked SocialLogin, development-only opt-in, Expo Go exclusion, backend provider checks, profile flags and invalid release settings. | **Email only.** Keep Google and other providers disabled on the hosted project and verify the installed binary. |
| D5 · P1 · Paid receipts | Reran issue-date and rate edits after payment. Postgres rejected both, status reversal, item deletion and invoice deletion with P0001. Reviewed parent row locks, payment chronology, snapshot protection, transactional paid imports, cascade exception and disabled edit paths. | **Named database checks passed.** Approve corrections and verify locked actions and interrupted payments on hardware. |
| D6 · P1 · Sensitive storage | Inspected native AES-GCM envelopes, slot binding, scoped SecureStore keys, device-only unlock setting and Android backup configuration. Adapter tests exercise plaintext migration, tamper detection, lost keys and ciphertext swaps. Sign-out retains encrypted drafts. | **Adapter evidence only.** Test Keychain, Keystore, database remnants, OS restore, offline sign-out, reinstall and deletion on hardware. No web assurance. |
| D7 · P1 · Native acceptance | Reviewed the [physical device matrix](PHYSICAL_DEVICE_TEST_MATRIX.md). The harness substitutes native behavior. | **Open.** No signed runs. All 19 scenarios on each platform require evidence. |
| D8 · P1 · Cache lockout | Injected malformed and nested invalid data and unsupported versions. Verified retry, transient read recovery, backup refusal, original preservation, read-back before replacement and account switching. | **Local checks passed.** Verify low disk space, interrupted recovery and assisted restore on hardware. |
| D9 · P1 · Assistant and plans | The release tab explains unavailability and directs users to working business tabs. The active experience and plans require the development flag and local backend. Edge configuration rejects hosted, disabled and non-mock execution. Local tests cover isolation, quotas, contention and errors. | **Frozen off.** No beta mock answers, live AI or purchase flow. Mock tests measure deterministic behavior only. Verify navigation and backend denial on the release candidate. |
| D10 · P1 · Feedback | Reviewed Help and BetaFeedback. Diagnostics default off. Tests check categories, invalid recipients and opt-in version and platform. The draft contains blank prompts and opens for user review with a sender-address warning. | **Draft generation tested.** No message sent. Prove inbox delivery, triage, withdrawal and incident response. |

## Security advisories and dependency changes

Compared the archived 21 December JSON to full and production-only npm lockfile audits on 23 December before patching and 26 December after patching. npm counts dependent packages as well as the affected code. The original 12 high and five moderate package entries represented six direct advisories. The new two high and five moderate entries represent **11 direct advisories**. The count changed on the unmodified sprint lockfile before the Expo patches.

### All 17 prior entries

| Prior severity | Affected dependency chain at the time of the report | Current assessment |
| --- | --- | --- |
| High · 3 | xcode 4.0.0 → simple-plist 1.3.1 → plist 3.1.1 | Historical binary plist finding. Range corrected by the publisher. |
| High · 6 | @expo/config-plugins 58.0.14 uses xcode. @expo/config 58.0.13, @expo/inline-modules 0.2.11, @expo/prebuild-config 58.0.21 and expo-splash-screen 58.0.15 use config-plugins. @expo/metro-config 58.0.28 uses config. | Inherited build-time finding. npm reported no separate vulnerable function for these packages. |
| High · 3 | @expo/cli 58.1.26, @expo/local-build-cache-provider 58.0.13 and expo 58.1.4 inherit through config or its consumers. | Same corrected finding. Expo remains moderate through fingerprint. |
| Moderate · 2 | @expo/fingerprint 0.22.0 → minimatch 10.2.6 | Both still moderate. Build-time globs. |
| Moderate · 3 | react-native-svg 15.16.0 → css-select 5.2.2 → css-what 6.2.2 | All remain. css-select is now high through a second child, domutils 3.2.2, also high. |

[GHSA-rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp) describes recursive binary plist parsing that could exhaust a Node process. The [GitHub advisory API](https://api.github.com/advisories/GHSA-rwwr-mcmf-whxp) returned the corrected range `>=5.0.0 <5.0.1` on 23 December, updated at 15:33 UTC. Earlier text showed a broader range. Installed plist 3.1.1 uses an XML DOMParser and simple-plist delegates binary input to bplist-parser. The named binary parser is absent on this path. Keep native build inputs trusted. No override warranted.

### Active advisories

| Library and vulnerable function | Impact with hostile input | First patched version |
| --- | --- | --- |
| minimatch [glob expansion](https://github.com/advisories/GHSA-g3hv-75wg-m249) | Excessive resource use | 11.0.1 |
| minimatch [escape](https://github.com/advisories/GHSA-c859-jr93-m5j4) | Literal path matches unintended files or omits intended files | 11.0.8 |
| css-what [delimiter handling](https://github.com/advisories/GHSA-4x64-245j-54h4) | Re-emitted CSS escapes selector scope | 8.1.0 |
| css-what [parser](https://github.com/advisories/GHSA-2xp8-p559-r942) and [serializer](https://github.com/advisories/GHSA-9j36-46c5-8qff) | Nested selectors exhaust the stack in either direction | 8.1.0 for both |
| domutils [removeSubsets](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [getFeed](https://github.com/advisories/GHSA-67qx-9g9r-35qr) · high | Excessive CPU on wide or deep trees and memory amplification in feeds, respectively | 4.1.0 for both |
| domutils [find and findAll](https://github.com/advisories/GHSA-qx47-vpjg-465w) and [compareDocumentPosition](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) | Quadratic time on deep trees | 4.1.0 for both |
| domutils [text extraction](https://github.com/advisories/GHSA-f3vc-4w2g-4762) and [findOne, existsOne and getElementById](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) | Deep input exhausts the call stack | 4.1.0 for both |

**Production reachability.** Fingerprinting uses build inputs. I found no workspace input to glob or escape APIs. Review changes to ignore patterns and restrict builds to trusted inputs. The only app SVG imports are in onboarding, RevenueChart, EmptyArt, Icon and ProjectCard. They draw local primitives. No user-controlled SVG markup, URI loader, CSS selector or feed parser path was found. The installed SVG CSS implementation also supplies its own removeSubsets and findAll adapter. Dormant library code can still ship. Treat any future introduction of remote SVG, CSS, feeds or untrusted build patterns as a reason to reopen this decision.

**Patch decision.** The parents require minimatch ^10.2.6, css-select ^5.1.0, css-what ^6.1.0 and domutils ^3.0.1. Registry inspection found no patched leaf release in the supported majors. SVG 15.16.2 still requests css-select 5 and Expo 58.1.5 still requests fingerprint 0.22. npm proposed downgrades to Expo 52.0.49 and SVG 10.0.0. No force, incompatible override, exclusion or suppression was used. These are open risks with no demonstrated untrusted input path in the frozen scope. Track upstream fixes, re-audit before every build and obtain named residual-risk acceptance before hosting.

## Verification changes and results

- Preserved the remediation work on top of `c05f189508cbdae2207eebd33b86d99566444117`. The starting 193-file non-Markdown snapshot matched the sprint report. No application feature, navigation, branding or database migration was added during verification.
- Restarted the local Frelio Docker stack normally with its existing database volume. The running GoTrue site URL had been stale. The new value is `frelio://auth/callback`. No database reset. The previously unhealthy local Vector logger was excluded at startup. Centralized logging remains untested.
- Added the strict fallback and PKCE round trip in `tests/first-workspace.test.mjs`. Extended `tests/remediation.test.mjs` to reuse the pre-deletion session. Its profile and invoice queries returned no rows, the original access token failed Auth lookup and its refresh token failed renewal. This checks these endpoints only. It does not establish instantaneous revocation across every JWT consumer.
- Added elapsed time and pending loader names to `tests/workspace-harness.mjs`. Failure diagnostics contain no workspace contents or IDs.
- Applied the six SDK 58 patches recommended by [Expo CLI](https://docs.expo.dev/more/expo-cli/#install) in package.json and package-lock.json. Expo 58.1.4 → 58.1.5, @expo/ui 58.2.0 → 58.2.1, expo-linking 58.0.17 → 58.0.18, expo-router 58.1.1 → 58.1.2, expo-splash-screen 58.0.15 → 58.0.16 and expo-sqlite 58.0.19 → 58.0.20. The initial 19/20 Doctor result identified these mismatches. A network reset interrupted installation. The Expo retry used cached packages and all six installed versions match the lockfile.

### Final validation on the patched tree

Windows, Node 24.18.0, npm 11.16.0, local Supabase CLI 3.6.0. Synthetic accounts and a local mail sink were used. The script `scripts/verify-beta-local.ps1` enabled the local AI tests and ran two test workers.

| Check | Evidence |
| --- | --- |
| Complete app regression | 145 passed in 82.65 s, zero failures or skips. Includes auth, onboarding, client/project/task/milestone management, finance, storage, navigation, feedback, mocked providers and local Edge integration. |
| Database | 201/201 assertions across eight pgTAP files. Catalog check found RLS enabled on all 11 public and six private tables. Two-user policies, privileges, billing snapshots, cascades, financial integrity and assistant isolation exercised. |
| Populated upgrade | 1/1 passed in 7.54 s with concurrent registrations and existing records preserved. No skips. |
| Database lint and advisors | No public/private schema errors and no warning-level advisor issues. CLI emitted a future deprecation notice for the advisor command. |
| Financial precision | Independent Postgres numeric query and app test agree at 630,846,351,288.82 for 854.092 × 432,629,593.75 with 3.68% discount and 77.25% tax. Covered separate currencies, paid dates and the Johannesburg month boundary. |
| TypeScript and lint | `npx tsc --noEmit`, `npx expo lint` and `node node_modules/eslint/bin/eslint.js supabase/functions --no-cache` all exited 0. |
| SDK and dependencies | Expo Doctor 20/20. Expo install --check and npm ls --depth=0 exited 0. |
| npm audit --package-lock-only | Full and --omit=dev both exited **1**. Each reported zero critical, two high and five moderate package entries. See reachability analysis above. |

Before and after verification, the local aggregate counts were four users, four workspaces, two clients, two projects, zero tasks, zero milestones, three invoices, two expenses, two AI usage rows and four messages. These counts check cleanup only. They cannot establish byte-level equality. The non-Markdown working-file fingerprint after patching was `161daeb0d23fbf987c296674d98b4f707158a5f736fe89b0d4b1bb0ded918897` over sorted paths and SHA-256 digests. Lockfile SHA-256 was `63640dc8bd92d4504149cbdc95fc44dc24d6864d6a4ed9641294d5314c9fae66`.

### Intermittent failures

The three archived failures stopped at the same readiness assertion. The harness polls 100 times at 25 ms intervals for workspace readiness and four loaders. Individual operations can span multiple database requests and storage checkpoints. A separate test in the same log exceeded 111 seconds. This is consistent with contention but does not prove its cause. The failing check occurred before the business assertions. No timeout was widened and no test was skipped.

| Scenario | Three focused two-worker repetitions | Final full run |
| --- | --- | --- |
| Missing invoice references and occupied numbers | 3/3 passed | 3.16 s |
| Milestone reorder, rename and removal | 3/3 passed | 2.87 s |
| Restart during partial milestone reorder | 3/3 passed | 2.36 s |

Times above are whole-test durations. The issue did not recur in either full run during verification. If it recurs, capture the new loader diagnostic and local database latency, then compare a single worker against the standard two before changing any timing.

### Production-mode export evidence

`npx expo export --platform ios --platform android --max-workers 2` finished successfully with the beta profile and dotenv disabled. Metro could not deserialize its old cache and completed a full crawl. Both Hermes dumps contained the synthetic host, public fixture value, test support address and the AI-unavailable message. Neither contained a match for local environment values longer than 12 characters, scanned credential patterns, the OpenAI endpoint, removeSubsets, getFeed, css-what or minimatch. A string scan supports the source review but cannot prove complete absence of code or credentials.

| Hermes output | Bytes | SHA-256 |
| --- | ---: | --- |
| iOS | 5,503,591 | `b75941a98f0c16ee54db1cb34fdeb396a15d2a774126559f2e01f1c684d684cf` |
| Android | 5,721,176 | `c53e9e3c64ff1d24d8cd8654ca9c8648405d65995f53d56cf7a39de604a2ddb7` |

These are JavaScript production exports. They do not verify native signing, OS delivery, startup, secure hardware or store distribution.

## Git checkpoint

- Created local `beta-release-2026-12-27` from `feature/authentication-clients-projects` at `c05f189508cbdae2207eebd33b86d99566444117`. Verified the original branch and origin agreed. Main stayed at `43879551f3f949011040f87fd7398adce8410e50`.
- Verified implementation commit `f43bf9e53ff556e52f4cf59a5b0fe7a7eb699c95` contains 59 files, 2,247 insertions and 349 deletions. Message is “Prepare Frelio for closed beta: security, financial integrity, authentication and release configuration”. This report follows in a documentation-only commit. Use `git show --stat f43bf9e` for the file manifest. Commit identity uses the verified GitHub owner's noreply address locally.
- Reviewed the index, working files, ignored paths, templates, staged additions and bundles. No recognized secrets, private keys, real personal contact details, dumps or build outputs were identified in the checkpoint. Only example environment files were included. Local dotenv, generated Android tree, Expo state, output directories, dependency cache and Supabase temporary directories remain ignored. The local Auth configuration includes a private LAN redirect for development. Never reuse it on the hosted project. Pattern scans do not certify the entire repository history.
- **Push withheld.** The only remote is the public [GitHub repository](https://github.com/Lionell-Fra07/Frelio). The remote branch list contained main and the original feature branch. No tracked Actions or EAS workflow, active repository hook, GitHub deployment, environment, Pages site or check run on the base commit was identified. GitHub administration showed an installed Vercel app. The visible Vercel team had no matching project. The installation API returned 403 and further configuration required reauthentication. Other scopes could not be ruled out. [Vercel Git integration](https://vercel.com/docs/git) can build branch previews. Before pushing, verify the complete installation and any other deployment connections with the owner, then recheck origin and the target branch. No remote ref or deployment setting changed.

## Outstanding approvals and release blockers

1. **Founder and privacy owner** must name the operator, approve tester eligibility, data rules, lawful handling, processors, regions, retention, backup disposal, contact routes and paid-record corrections. Approve and publish privacy, terms, support and off-device deletion pages. Until then use synthetic data only.
2. **Infrastructure and security owners** must accept the documented residual dependency risk or update dependencies, select a dedicated isolated project and approve access, secrets, backup and restore. A separately authorized deployment must verify migration parity, RLS, deletion, JWT settings, rollback, redacted logging and monitoring. Leave hosted assistant routes unavailable, social login off and payments inactive.
3. **Identity owner** must prove confirmation and recovery via SMTP, rate limits and exact app callbacks. Use the reviewed HTTPS confirmation flow in [AUTH_SETUP.md](../AUTH_SETUP.md). The local development token-hash link is deliberately rejected by the release. Do not upload the local template or LAN and Expo Go redirects.
4. **Mobile and QA owners** must confirm identifiers, EAS ownership, environment, signing and build numbers. Separately authorize and install signed internal builds. Run every device matrix row, including logout and restore, account isolation, concurrent edits, currency boundaries, failures, navigation, accessibility and performance. No TestFlight external review or Play closed-track acceptance is claimed.
5. **Operations** must prove monitored feedback and privacy intake, rehearse incident response and withdrawal, finalize the [tester guide](BETA_TESTER_GUIDE.md) and complete the [release checklist](BETA_RELEASE_CHECKLIST.md). App scope remains status-only invoices, text milestones and device preferences. Sign off on the limitations before any invitation.

The decision permits **planning and preparing** a hosted beta only. Deployment, real client data and distribution remain on hold pending separate approval.
