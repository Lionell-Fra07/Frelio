# FR-BETA-001 · iPhone web registration

27 December 2026 · **CLOSED. Physical iPhone acceptance passed on 27 December 2026.**

## Diagnosis

At 21:04:31, 21:04:48, 21:05:27 and 21:07:05 UTC, beta Auth recorded POST /signup responses of 403 from the invitation hook. Each request targeted the exact Netlify callback. The only approved entry was the support address. The founder confirmed using a different address on the phone. The deployed hook denied that exact address before the change. The app had no message for that hook response and displayed its generic fallback. Mobile WebKit reproduced the failure with an unlisted synthetic address.

There were zero Auth users, identities, sessions, profiles or workspaces before remediation. The hook runs before insertion, so the failed attempts did not reach provisioning or SMTP. The enabled AFTER INSERT trigger on Auth users calls the private provisioning function with a fixed search path to create the linked workspace, profile and preferences.

## Changes and evidence

- With explicit approval, added only the founder's iPhone address to the private beta list. The hook accepted it and still rejected an unknown address. Two entries are now approved. All 11 public tables still have RLS. No changes to policies, triggers, password rules, confirmation, production, APKs or paid plans.
- Verified the static Netlify client contains the beta origin and corresponding publishable key, with no production reference. The deployment uses build-time values. No corresponding Netlify runtime variable overrides were listed. Email is enabled, confirmation required, and the hook and exact callback settings matched the expected configuration. The web destination is [the beta callback](https://frelio-beta-951e.netlify.app/auth/callback).
- The signup form explains invitation-only access. Only the specific hook denial produces the invitation message. Rate limits, registration pauses, temporary failures and unknown errors have separate safe guidance. No rejected address, raw server error, credentials or allowlist contents are shown.
- At 21:13:21 UTC registration returned 200. At 21:13:32 the confirmation returned 303 to the web callback. The founder received the message. Beta recorded exactly one confirmed user with one identity, profile, owned workspace and preferences row. A password attempt at 21:14:56 failed with invalid credentials. The next attempt at 21:15:06 returned 200. The founder confirmed the workspace opened on the iPhone. The account is retained.

## Deployment and regression checks

Netlify Free deployment `6b317f42b4d5f9721b7e02ec` introduced signup guidance. Deployment `6b3180b845aab6c4361cd3ba` added same-browser instructions and password sign-in guidance for failed callbacks. Both targeted only the dedicated beta site.

All 35 targeted checks passed, including local Supabase confirmation, replay rejection, password recovery and provisioning. Expo lint, TypeScript, web export and Git whitespace checks passed. Mobile WebKit verified a real 403 and the new invitation message on the final deployment. The final bundle and live Auth settings passed the beta configuration checks.

## Callback follow-up

Before the cross-browser change, the confirmation did not automatically establish a session on the phone. There was no corresponding PKCE exchange in Auth logs. In isolated WebKit tests with simulated Auth responses, a second tab in the same browser sent a matching PKCE verifier. A separate browser context reproduced the no-exchange failure. The original iPhone browser context is unknown, so this is a possible explanation. Do not bypass PKCE or reuse the old link.

## Cross-browser signup change

Netlify beta deployment `6b3182a045db529e38de8c4e` supersedes the guidance-only deployments. The scoped Supabase Auth push changed only the confirmation subject and body on `glrvpyvyiprhsfyhuhzh`. A second comparison reported Auth up to date. The [confirmation template](../supabase/templates/beta-confirmation.html) selects the fixed HTTPS fragment link only for the exact beta web signup destination. All other destinations use the standard confirmation URL. Recovery and native PKCE remain unchanged. Older emails retain their original behavior.

The signed-out browser opening the new email submits a single-use signup proof to Supabase via verifyOtp. It needs no data from the original browser. The proof is a private credential. Do not forward it or open an unsolicited confirmation. It stays out of the HTTP request to Netlify. The client removes the fragment, refuses to replace an active session and waits for authenticated workspace readiness. A browser that opens the email owns the session. This does not transfer that session to another browser, and an ephemeral mail browser may lose it when closed.

39 targeted tests passed with no skips, plus Expo lint, TypeScript, web export and whitespace checks. WebKit loaded the deployed client with Supabase requests routed to local Docker. A fresh context reached Home without a password, verification returned 200 and profile and business reads succeeded. Another clean context replaying the proof received 403. Both URLs were scrubbed. The real hosted hook still denied an unlisted synthetic signup with 403. All 11 public tables retained RLS.

## Physical acceptance and closure

The founder registered on a physical iPhone with the temporary authorized alias, received the hosted email and reached the dashboard automatically without manual sign-in. The founder confirmed continued sign-in during navigation. The browser names and private browsing modes were not confirmed. Separate browser contexts were tested independently in WebKit.

On 27 December 2026 at 21:37:08 UTC, beta Auth recorded one successful POST /verify (200). Email confirmation and sign-in were about 7 ms apart. One session and one owned workspace existed before cleanup. The deployed client with local Supabase retained authentication through Home, Clients and Home. A full reload returned to sign-in as intended for memory-only web sessions. This acceptance covers active navigation and automatic entry. It makes no claim about persistence after closing the page or long-duration refresh on iPhone.

The closing run passed 39 tests, Expo lint and TypeScript. The temporary allowlist entry and matching confirmed Auth user were removed in one guarded transaction. Checks found no remaining test identity, session, refresh token, profile or workspace. Both permanent founder entries were preserved. The phone account retained its session and workspace. The support address had no registered Auth user before or after cleanup.

Registration, confirmation, automatic dashboard entry and in-session navigation passed. External distribution remains on hold under the broader release checklist.

For rollback, restore the standard Supabase confirmation template and subject first. Retain the new web handler until outstanding links expire. Use the isolated beta project reference and a template-only config. Never push the development Auth configuration.
