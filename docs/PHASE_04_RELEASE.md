# Frelio controlled beta · 28 December 2026

## Release scope

Controlled founder validation only. External enrollment and public release remain on hold. Follow [the acceptance and entitlement procedure](PHASE_04_ACCEPTANCE.md). No external invitations, real Premium grants, billing changes or language model connections were made.

The release branch is `beta-release-2026-12-27`. Changes include registration and isolation checks in `3bde9b2`, deterministic assistant and plan-aware prompts in `717eac1`, temporary access in `a599a95` and scoped server reads in `795d594`.

## Verification

| Gate | Phase 03 | Phase 04 |
| --- | --- | --- |
| Full app suite with local Docker | 168/168 | 172/172 serial, no skips |
| pgTAP suites 001–008 | 201/201 | 201/201 |
| Expo Doctor | 20/20 | 20/20 |
| Upgrade rehearsal | 1/1 | 1/1 |
| Expo lint, TypeScript, database lint, local advisors | Passed | Passed |
| Optimized beta web export and staging | Passed | Passed |

The full suite includes the assistant integration tests. The four additional tests cover all three tiers and acceptance of the suggested questions before reservation. Hosted follow-ups now offer standalone deadlines and revenue questions instead of unsupported currency, comparison, ranking and refresh prompts. The local mock remains available. The signed-in plan comes from the server. Approval, entitlement and hosted default privilege checks run separately in a rolled-back transaction.

## Hosted evidence

Only the dedicated Supabase beta received the two SQL overlays under supabase/beta. The first hosted transactional test exposed missing server reads despite a green local suite. The second migration grants service_role only the report columns required across eight tables. It grants no writes or client access. The local rehearsal now removes broad local server reads inside its transaction to reproduce that condition.

Hosted rollback tests passed for eligibility, disabled users, isolation, expiration, revocation, underlying Pro restoration, usage preservation, Premium report access and request reservation. An additional transaction exercised ai_begin, ai_complete and ai_threads under service and authenticated roles, including denial to another identity. All fixtures rolled back. These are database checks, not a hosted browser sign-in. RLS remains enabled. No function code change was needed beyond the existing Phase 02.1 deployment. Web preflight returned 200 and unauthenticated POST returned 401.

Netlify deployment `6b3299e1ebc45021b3c89d40` retained [the beta domain](https://frelio-beta-951e.netlify.app/). The entry, common and assistant JavaScript matched the staged files byte for byte. Chrome rendered sign-in. Callback, fallback and assistant routes returned 200. The beta host, publishable key and workspace flag were verified in the build. The SDK contains a literal secret-key prefix check, with no matching privileged key value.

## Android internal build

[Install Android build 5](https://expo.dev/accounts/lionzo07/projects/Frelio/builds/d0897bcc-f8e7-4cf6-9836-38720b47c63f). EAS finished the beta-apk profile from 795d594 after the local config check was retried with explicit beta preview values. Android Free usage was 3/15 after completion. No paid build was requested.

Google apksig verified v2 signing and the same certificate as build 4. AAPT confirmed com.lionzo07.Frelio, version 1.0.0, code 5, minimum API 24, target API 36, backup disabled and the browsable frelio scheme. Hermes contained the beta host, matching publishable key, frelio://auth/callback and enabled workspace flags. No production ref, model endpoint or privileged credentials were detected. The raw binary prefix hit resolved to a standalone ten-character SDK string in the Hermes string table. No installation or physical acceptance is implied.

APK SHA-256 `ADFFDEE48B6A48BC10489134D1B3308D36BDCC7CDBB0F1D5951231BBC39898F5`.

## Security and reliability

- The scoped npm update trial changed three development dependency versions without reducing the advisory count. The original lockfile and installed versions were restored. Both high and all five moderate package findings remain. No overrides or audit suppressions. The high domutils findings involve document processing through css-select and react-native-svg. Treat both platforms as potentially affected. The app uses trusted SVG primitives and no untrusted document parsing route was identified. Do not accept arbitrary SVG, XML or CSS. Keep minimatch isolated to trusted build inputs. Recheck SDK-compatible fixes before broader release. See [Phase 03](PHASE_03_READINESS.md) for advisory references.
- [Leaked-password protection](https://supabase.com/docs/guides/auth/password-security) remains unavailable on Free. Keep invitation enforcement, confirmation, throttling, unique password-manager passwords and recovery controls. Three private configuration tables have RLS with default denial.
- The concurrent invoice loader timeout remains an open reliability issue. Serial success does not establish the cause. Repeat under concurrent load separately and retain the original timeouts.
- EAS reported 2 of 15 free Android builds used before submission. Netlify reported the credit-free plan with 300 included credits and no exceeded quota. Supabase Free showed 13 of 500,000 invocations and no overage at inspection. Usage reports can lag. No upgrade, payment or external AI request was initiated.
