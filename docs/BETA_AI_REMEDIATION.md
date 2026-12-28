# Phase 02 — Assistant beta readiness

**Conditional pass for local development. Hosted chat remains unavailable.**

The deployed web assistant route displays its unavailable state when the client gate is closed. The release validator and Android beta profile require the assistant to be disabled. The client also requires development mode and a local Supabase URL. The beta function inventory contained only `delete-account`. No assistant events appeared in the preceding 24 hours of queried gateway and function logs. A valid login cannot activate chat in those builds.

## Run the local mock

Start the local Frelio Docker stack with migrations applied and the local Edge runtime running. Use disposable local accounts and fictional records. From the repository root, run one of these PowerShell commands at a time.

| Target | Command |
| --- | --- |
| Web on the laptop | `./scripts/start-local.ps1 -Web` |
| Android on the same trusted Wi-Fi | `./scripts/start-local.ps1` |

Add `-CheckOnly` to check Auth and the assistant handler without launching Expo. The probe expects the configured handler to reject an empty payload. It does not validate a signed-in conversation. The launcher overrides app environment, assistant flag and Supabase settings for the local session and restores them on exit. A plain Expo start may pick up a hosted URL instead.

Open the personal workspace and AI tab. Check for **Local · Mock mode**. Ask “Help with a proposal”, then “Outstanding invoices”. Reopen the conversation, switch accounts and confirm the history disappears. Repeat on a browser and physical Android phone before distribution.

## Scope and evidence

MockAIProvider gives scripted guidance and formats read-only results from synced workspace records. It performs no live inference. The OpenAI adapter has no active transport in the handler. The existing monthly allowances are 5 Free, 50 Pro and 150 Premium sends. Individual reports also have plan requirements.

The targeted Node run passed 68 tests with local integration enabled. The three AI SQL suites passed 47 checks. Coverage includes saved turns, general and empty results, client revenue, invoices, expenses, deadlines, priority ordering, quota contention, network retries, session errors and account isolation. Platform rendering used React tests with simulated native components. Both launcher probes passed. Lint and typecheck passed.

The local tests used the running Docker stack. No remote function, configuration, provider, billing or data changes were made. Before enabling hosted chat, approve a provider, data-sharing rules and spending controls. Wire the existing server adapter in a separately reviewed beta deployment, validate JWT ownership, quotas and failure handling, then test the signed-in web and Android builds before opening the client gate.
