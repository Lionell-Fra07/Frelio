# Frelio AI Phase 02

Local implementation and verification report · 21 December 2026

## What changed

Since Phase 02.2, every signed-in plan sees **Home → Clients → AI → Projects → Finances**. The Home avatar opens Profile & Settings at the existing `/more` address. The AI tab stays mounted across tab changes. Mock conversations require a development build, local Supabase and a loaded personal workspace. The existing Edge Function selects the local mock provider. There is no model streaming, paid API request, hosted deployment, checkout or client-side entitlement control.

The audit confirmed a personal workspace per account, device-only demo records, a shared Expo theme, Supabase authentication and Phase 01 server-side quota reservations. The existing database linked conversation deletion to usage through a cascading foreign key. A direct delete would have refunded quota. The new deletion path separates that accounting from private content.

## Experience

- The greeting uses the profile first name when available. Suggested questions prioritize overdue work, unpaid invoices, deadlines, recent financial activity or projects. The welcome insight comes from verified counts. An empty workspace gets a planning prompt.
- The conversation uses Frelio typography, teal and emerald accents, the brand mark, safe-area insets, a multiline composer, a subtle iOS blur with an opaque fallback, and motion-aware press and entry transitions. The transcript follows the latest message until the reader scrolls away. **Latest** returns to the end.
- Questions and replies appear in chronological order. Preparing a mock reply shows a progress indicator until the full response arrives. The mock does not stream. Copy uses the Expo clipboard with Android sensitive-content signaling and local-only, two-minute expiry options on iOS. The OS controls actual clipboard behavior.
- The clock icon opens history. Search looks for literal text in titles and message bodies, including earlier pages. History pages contain 30 threads. Earlier messages load in pages of 40. The plus button starts a new chat. An empty thread is saved only after the first successful reply.
- Open a conversation and tap the three dots to rename it or confirm permanent deletion. The private welcome switch hides personal details and recent titles on the welcome screen for the current visit. An overlay obscures the view when the app becomes inactive. This is a best-effort privacy measure and does not prevent screenshots.
- The usage row shows remaining requests and the next reset. The plan comparison uses server configuration. **Refresh usage** checks the latest allowances. A blocked account can still manage its own history. Free, Pro and Premium currently allow 5, 50 and 150 monthly sends. Each regeneration uses one request and appends a fresh pair so the previous result remains available.

## Data and security

The local migration adds optional structured snapshots to assistant messages. Existing messages remain intact and display their original text. The new provider-independent snapshot contract validates dates, currency codes, exact decimal strings, counts, task completion and row shapes. The Edge Function builds the snapshot from database results and sends a separate copy to the provider. New business cards use the validated snapshot. No generated text is parsed for financial values. Each stored snapshot represents its original date and may differ from current records.

The original ledger rules continue to apply. Revenue is based on payment date. Outstanding balances include sent invoices. Expenses use expense date. Each currency stays separate. Business dates use Africa/Johannesburg. Project and deadline lists are limited to eight entries. The deadline window includes today and the next six days. Monthly allowances reset at 00:00 UTC on the first day of the month.

The new database functions have fixed search paths and explicit grants.

| Function | Execution and scope |
| --- | --- |
| `ai_threads` | Signed-in caller and RLS. Reads history pages, searches and resolves request receipts for the owned workspace. |
| `ai_overview` | Service role after an ownership check. Returns activity counts, plans, current usage and reset time. |
| `ai_begin` | Service role. Looks up bounded context or an owned regeneration source, then delegates to the original atomic reservation. |
| `ai_complete` | Service role. Persists both messages and the verified snapshot in one transaction. |
| `ai_manage` | Service role. Locks the owner, verifies both owner and workspace, then renames or deletes the selected thread. |

Deletion refuses an active reservation. It removes messages and snapshots, detaches usage, and removes the title and thread. A replacement check constraint allows a completed usage entry without a conversation only when it is explicitly marked erased. The request ID, owner, time, tier, provider and accounting status remain for quota and replay checks. Removing the account still cascades to these records. Applying the migration itself deletes no records.

A request accepts no client-supplied facts, provider, user identity or plan. Conversation context is restricted to the same owner, workspace and thread. It contains up to three prior prompt excerpts of 300 characters and their topics. Queries such as **Only USD**, **What about ZAR?** and **Show all currencies again** resolve the prior topic and retrieve current facts. Regeneration uses the saved question and topic. Legacy text-only replies can be asked again using their original question. This is deterministic, single-topic matching. General reasoning, arbitrary date ranges and multi-turn model quality have not been evaluated.

The client checks the account before and after each request and aborts on unmount. A changed owner or workspace remounts the screen with fresh state. When a reply is lost, retry checks the server receipt. A successful receipt opens the saved thread, an unknown receipt reuses the same ID, and a confirmed failure permits a new request ID. Failures remain subject to the burst limit. No new assistant code logs questions, replies, credentials or raw provider errors.

## Files

| Area | Created | Modified |
| --- | --- | --- |
| Mobile | [Welcome, history and settings](../src/components/assistant/Library.tsx), [transcript](../src/components/assistant/Transcript.tsx), [business cards](../src/components/assistant/BusinessResponse.tsx), [conversation state](../src/services/use-assistant.ts) | [Assistant screen](../src/app/(tabs)/assistant.tsx), [Profile & Settings](../src/app/more.tsx), [icons](../src/components/ui/Icon.tsx), [mobile service](../src/services/ai.ts) |
| Edge | [Shared snapshot validation](../supabase/functions/_shared/assistant.ts) | [Request handler](../supabase/functions/assistant/handler.ts), [providers](../supabase/functions/assistant/providers.ts) |
| Database | [Phase 02 migration](../supabase/migrations/20261221003854_ai_conversations.sql) | [Generated database types](../src/types/database.generated.ts) |
| Tests | [Conversation assertions](../supabase/tests/007_ai_conversations.sql) | [Offline and screen tests](../tests/ai.test.mjs), [local integration tests](../tests/ai-local.test.mjs), [database test guide](../supabase/tests/README.md) |
| Setup | This report | [Package manifest](../package.json), [lockfile](../package-lock.json) for Expo Clipboard 58.0.4 |

## Physical-device walkthrough

1. Keep Docker Desktop and the Frelio local stack running. The migration is already applied on this laptop. If the local function server has stopped, run `npx.cmd supabase@3.6.0 functions serve` from the repository root. Leave JWT verification enabled.
2. On the same trusted Wi-Fi network, use the local Expo Go QR code on port 8082. To start a new session when needed, run the command below in a separate PowerShell terminal. The existing launcher overrides hosted environment values only for that Expo process.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

3. Use an SDK 58-compatible Expo Go installation. Sign in with a local test account, open the personal workspace and go to **AI** in the center of the navigation bar. Confirm **Local · Mock mode**. Demo mode should show the tab without exposing personal conversations.
4. In a test workspace, save expenses for this month in two currencies. Ask about expenses, follow up with **Only USD**, then copy the result. Change a synced expense and regenerate the earlier question. Check both the new and original snapshots and the remaining usage.
5. Enter a multiline draft. Test keyboard opening, dismissal, manual scrolling, **Latest**, larger text, light and dark mode, reduced motion and reduced transparency. Check the background privacy cover, clipboard behavior and screen-reader labels on each platform.
6. Search by message and renamed title. Cancel a deletion, then confirm deletion of the test conversation. Verify history no longer contains it and the monthly balance stays unchanged.
7. Switch to another account and check the previous account's draft, title, messages and recent activity are absent. Interrupt Wi-Fi on a test request, reconnect and retry. A success already saved should appear only once. Check plan comparison after using the test allowance.

## Docker investigation

The local Vector log collector repeatedly failed to list containers. Its configured Docker source is `http://host.docker.internal:2375`. Docker Desktop refused the TCP connection. Vector then reported that its sources had finished, exited with code 0 and restarted. The database, Auth service, Edge runtime and API were working during testing. Centralized log collection remains impaired. No Docker daemon setting, port, volume, container or project configuration was changed to work around this. A future infrastructure task can evaluate a supported, restricted logging transport.

## Phase 03 readiness

The local conversational flow is ready for further development. Remaining checks include hands-on iOS and Android usability, accessibility, performance on long real conversations, production retention and disclosure decisions, and a supported logging configuration. The OpenAI adapter remains disconnected. A real-provider evaluation, privacy review, cost controls and explicit activation are separate future work.

## Verification

| Check | Observed result |
| --- | --- |
| Node tests with local integration enabled | 86 passed, 0 skipped. Includes 14 AI offline and screen tests plus 6 local Edge integration tests. |
| SQL regression tests | 188 assertions passed across seven pgTAP files. All 172 existing assertions still pass. |
| Separate populated upgrade rehearsal | Passed, including in-flight registrations and preservation of existing records. |
| TypeScript, Expo lint and Edge ESLint | Passed. |
| Database lint and local advisors | Both schemas passed. No findings at warning level or higher. |
| iOS and Android | Metro returned HTTP 200 for both SDK 58 bundles, each with the Phase 02 screen and local backend. Local Auth health check passed. Physical devices were not exercised. |

The checks cover authorization, isolated accounts, deletion confirmation and persistence, search, rename, quota exhaustion and concurrency, filtering by currency, regeneration charges, stale-response rejection, lost-success recovery, reinvocation after failure, theme contrast and the structured data boundary. React component tests use native widget doubles. The OpenAI transport test uses a fixture only. The Node test runner emitted non-failing TypeScript module-format warnings.

With the local Supabase stack, Docker and function server already running, reproduce the checks from PowerShell with Node 24.

```powershell
$env:FRELIO_LOCAL_ANON_KEY = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
if (-not $env:FRELIO_LOCAL_ANON_KEY) { throw 'Local Supabase unavailable' }
$env:FRELIO_TEST_AI = '1'
node --test --test-concurrency=2 tests/*.test.mjs
node --test supabase/tests/upgrade-concurrency.test.mjs
$suites = Get-ChildItem supabase/tests -Filter '*.sql' | ForEach-Object { $_.FullName }
npx.cmd supabase@3.6.0 test db @suites
npx.cmd supabase@3.6.0 db lint --schema public,private --fail-on warning
npx.cmd supabase@3.6.0 db advisors --level warn
npx.cmd tsc --noEmit
npx.cmd expo lint
node node_modules/eslint/bin/eslint.js supabase/functions --no-cache
```

Implementation references include the SDK 58 [Clipboard API](https://docs.expo.dev/versions/v58.0.0/sdk/clipboard/), [Expo keyboard handling](https://docs.expo.dev/guides/keyboard-handling/), and [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).
