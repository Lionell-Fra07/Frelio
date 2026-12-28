# Phase 03 beta audit · 28 December 2026

## Release decision

Conditional GO for an isolated Phase 04 deployment. Hold external onboarding until a confirmed tester completes the hosted checks below. This audit made no deployment, entitlement, billing, schema or production changes.

## Regression evidence

| Local check | Outcome |
| --- | --- |
| 20 Node test files with Docker integration | 168/168 serial, zero skipped. [Previous distribution baseline](FREE_BETA_DISTRIBUTION_REPORT.md) was 149/149. |
| Eight pgTAP suites | 201/201, matching the previous assertion count. Foundation 28, isolation 42, privileges 39, billing and cascades 18, financial integrity 27, assistant foundation 18, conversations 16, intelligence 13. |
| Invitation overlay and repeat approval | Passed in a rolled-back transaction |
| Populated upgrade and registration concurrency | 1/1 passed |
| Local database lint and warning-level advisors | Clean |
| TypeScript, Expo lint, Expo Doctor | Passed, Doctor 20/20 |
| Optimized web export and staging checks | Passed, no publication |
| Android | Configuration checked only, no binary generated |

The initial concurrent run during export passed 167/168. The invoice editor test timed out after 4.8 seconds waiting on four workspace loaders. The unchanged serial run passed including this case. Keep this as a timing risk. No financial mismatch was observed. Coverage included auth and callbacks, switching and persistence, clients, projects, tasks, milestones, billing, expenses, dashboard totals, navigation, settings, deletion and assistant behavior. No physical-device results are inferred.

## Workspace Assistant

The staged web bundle has the preview project, matching publishable key and enabled workspace flag. Android's internal beta-apk profile sets the same host and workspace flag and disables dotenv. The general assistant remains disabled. The beta handler is pinned to the beta host, verifies the bearer with Auth, requires a confirmed nonanonymous account and uses fixed read-only report routes. Invite enforcement occurs at signup. Removing an invitation does not revoke an existing session.

Local integration used disposable accounts and the real local database. The beta handler test redirected Supabase traffic locally, checked destination origins and persistence, and rejected invalid credentials and another owner's workspace. It exercised client revenue, priorities, unpaid invoices, upcoming deadlines, revenue and expenses. No external model was called. Previous hosted checks showed an active JWT-protected function, successful preflight and anonymous rejection. No approved hosted session was available for an end-to-end test.

**Medium UX issue.** A separate handler probe with simulated Auth and a quota response showed all nine welcome prompts reached reservation. Four transcript suggestions failed before reservation, as did a general writing request. Examples include “Only USD”, “Refresh those figures”, “Compare that to last month” and “Which clients contributed the most?”. Before inviting testers, filter beta follow-ups against the accepted questions in the handler and add a parity test. No backend expansion is needed. The browser and Android component tests simulate platform APIs.

## Security and capacity

- Hosted Auth requires confirmation, has the invite hook and custom SMTP enabled and allows only the Netlify beta callback and `frelio://auth/callback`. The observed Auth email limit is 30 per hour. Confirm sender and delivery before group enrollment.
- Hosted RLS is active on 11 public tables, six private assistant tables and the invite list. Anonymous roles have no table CRUD there. Authenticated history, usage and message reads require user and workspace ownership. Clients cannot write private AI tables, grant access or run privileged report and reservation RPCs. The three policy-free configuration tables default to denial.
- Hosted plan limits are 5, 50 and 150 monthly sends for Free, Pro and Premium. The durable chat limit is 10 per minute. Direct reports have a separate 30-per-minute per-user guard per worker. It is not a global cap. Monitor invocation volume including history and rejected requests.
- **High dependency advisories, limited observed exposure.** Both npm audits flagged seven packages, two high and five moderate, with zero critical. The high findings involve domutils through react-native-svg and css-select. Other paths include css-what and minimatch through Expo fingerprinting. No untrusted SVG document parsing path was found in app source. Web output lacked the flagged removeSubsets and getFeed names. This does not prove absence from native code. Track SDK-compatible fixes and avoid accepting untrusted SVG or XML. See [removeSubsets](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) and [getFeed](https://github.com/advisories/GHSA-67qx-9g9r-35qr).
- **Medium residual account risk.** Supabase reports leaked-password protection disabled. [Supabase requires Pro or above](https://supabase.com/docs/guides/auth/password-security). On Free, encourage password-manager-generated unique passwords, retain verification and throttling, monitor failed logins and use recovery for suspected compromise. Consider increasing minimum length after checking signup and recovery compatibility.
- The web scan found no privileged key, embedded JWT, private key or model endpoint. A secret-key prefix match was the SDK's key-type check. Only example environment files are tracked. A future APK needs separate inspection.

## Temporary Premium proposal only

Scope this to assistant access. The existing private.ai_access record holds the normal tier and enabled flag, without expiry. Add a nullable beta_premium_until timestamp with time zone to that record in a future reviewed beta change. Keep the underlying tier intact. For a new override record retain the default Free tier. Do not change ai_limits, ai_catalog, workspace membership or billing.

Only a founder-operated database action should set or clear the timestamp for a verified, invited beta user ID. Record assignment, expiry and revocation without storing credentials. Resolve the effective plan on the server at request time for reservation, usage display and intelligence reads. Disabled accounts take precedence, then an unexpired beta grant, then the original tier. Revocation clears only the timestamp. Preserve usage counters on grant and expiry. Test expiry at the exact UTC boundary, disabled accounts, downgrade above quota, revocation, concurrent sends and two-owner isolation. No client role should acquire write privileges.

## Phase 04 and device acceptance

1. Check remaining [EAS](https://expo.dev/pricing), [Netlify](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [Supabase](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations) quotas before releasing. Account-specific balances were not verified. Stay within Free allowances.
2. Export web only with beta-apk public values, the beta publishable key, EXPO_NO_DOTENV=1, FRELIO_WEB_BETA=1 and EXPO_PUBLIC_WORKSPACE_ASSISTANT=beta. Run scripts/prepare-web-beta.mjs and publish only the staged directory to the existing beta site. Build and inspect a fresh internal Android beta-apk. Do not publish to production.
3. Confirm a non-invited signup fails. Approve two disposable external testers. Verify delivery, spam placement, mobile browser confirmation, replay rejection and dashboard ownership.
4. Confirm a fresh link on the originating Android installation, both cold and warm. Verify keyboard, scrolling, report rendering and navigation on Android and mobile web.
5. Send supported and unsupported questions against hosted beta. Verify saved history after sign-in, no unsupported charge, plan restrictions, and clear beta labels.
6. Switch accounts, verify no previous data or drafts appear, sign out and check back navigation. Delete only disposable fixtures. Record outcomes without tokens or email links.
