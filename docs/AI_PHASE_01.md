# Frelio AI Phase 01

## What runs today

The assistant runs inside the local Supabase Docker stack. No OpenAI key, model download, payment service or hosted project is needed. The mock uses rules and SQL aggregates. It cannot reason about free-form prompts, remember earlier turns, take actions, edit records or call an external model.

Frelio uses Expo SDK 58, Expo Router and a Supabase client shared with the authentication and workspace providers. Each account owns a personal workspace. Demo data and unsynced edits live on the device. The assistant reads the personal database only. This means its answer can differ from the screen while an edit is pending sync. Existing authentication, sync, ledger and billing flows are unchanged.

## Local startup on Windows

Use the Frelio project root with Docker Desktop and the local stack running. The commands use Supabase CLI 3.6.0. Check the target is local before applying pending migrations. The AI migration is `20261221001220_ai_foundation.sql`. On this development workspace it has already been applied. No database reset is needed.

```powershell
npx.cmd supabase@3.6.0 migration list
npx.cmd supabase@3.6.0 migration up
npx.cmd supabase@3.6.0 functions serve
```

Leave the function server running. If it is already serving, reuse it. No extra environment file is required. Keep JWT verification enabled. In another terminal, start the local Expo Go session with the existing Windows launcher.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

Use a trusted network shared by the phone and laptop. The launcher uses the WiFi adapter and overrides the Expo URL and public key for this process only. It uses port 8082 for Metro and port 54321 for local Supabase. If Metro is already serving this project on 8082, reuse its QR code. A regular Expo start can pick up a hosted URL from the root environment file and hide the assistant.

Sign in **with a local test account**, open the personal workspace, then **AI** in the center of the navigation bar. Choose a suggested question or type one. The heading and saved replies identify mock mode. Select a recent conversation to reopen it. The most recent 30 conversations and 40 messages per selected conversation are available. History reads do not consume a slot. A timeout after a successful database commit can hide a saved reply, so check recent conversations before resending.

## Implementation and access boundaries

- [Mobile service](../src/services/ai.ts) exposes `createAIService(userId, workspaceId)` with `send(message, signal, conversationId?, requestId?)` and `history(signal, conversationId?)`. It checks the session before and after, pins the bearer token, generates a UUID per turn and sets a 25-second invocation timeout. The [screen](../src/app/(tabs)/assistant.tsx) aborts pending work and resets local state on account or workspace changes. A server request already accepted may still finish for the original owner.
- [Edge entry point](../supabase/functions/assistant/index.ts) defaults to `MockAIProvider` only on allowlisted local runtime URLs. A hosted deployment marker, nonlocal region, missing Supabase credentials or any other provider setting disables the handler. The mobile route additionally requires development mode and a local URL. No client-controlled toggle is accepted.
- [Handler](../supabase/functions/assistant/handler.ts) accepts JSON POST requests to `/functions/v1/assistant`. Both actions require `workspaceId` and accept `conversationId`. A send also needs `message` and `requestId`. The server bounds the body to 16 KiB, prompts to 2,000 UTF-16 code units and answers to 6,000. It rejects extra fields including owner, plan, provider and supplied records. Auth verifies the bearer with the local user endpoint. Each Auth or database operation has a four-second deadline, and provider work has eight seconds.
- [Database migration](../supabase/migrations/20261221001220_ai_foundation.sql) places conversations, messages, usage, access and limits in the private schema with RLS. The authenticated history RPC runs as the caller. Owner policies check both user and workspace. The service-only reservation RPC verifies ownership and the conversation before reading facts. The completion RPC commits the conversation, ordered pair of messages and successful usage together. Composite foreign keys prevent cross-owner links. Auth account deletion cascades through the AI records.
- [Providers](../supabase/functions/assistant/providers.ts) implement `AIProvider`. The provider receives a prompt, a single topic and a limited set of verified data. It has no database credentials. The Responses API adapter requires an injected transport. No live transport is wired to it.
- Error codes distinguish invalid input (400), authentication (401), disabled access (403), unknown or foreign resources (404), duplicate or busy turns (409), limits (429), provider failure (502), unavailability (503) and timeout (504). The handler does not log prompts, tokens, or raw provider errors.

## Data rules

The business date uses Africa/Johannesburg. The app ledger uses device dates, so other time zones can differ around midnight. Mock matching selects one topic at a time. Answers state their scope even if a different period was requested.

| Prompt | Facts used |
| --- | --- |
| Outstanding invoices | All sent invoices including overdue balances. Drafts and paid invoices are excluded. |
| Monthly revenue | Paid invoices by payment date, first of the month through today. |
| Expenses | Expense date, first of the month through today. |
| Project progress | Up to eight projects by name. Completed projects count as 100%. Others use the rounded share of completed tasks or 0% with no tasks. |
| Overdue tasks | First eight pending tasks due before today, excluding completed projects. |
| Upcoming deadlines | First eight project and task deadlines from today through six days ahead. Completed work and undated items are excluded. |
| Business assistance | Fixed proposal and weekly review guidance. No invented balances or projections. |

Invoice totals round each quantity times rate to two decimal places, then round the discount, then the tax on the discounted amount. This follows the [ledger](../src/services/ledger.ts). Postgres uses exact numeric calculations and sends totals as strings grouped by currency. There is no currency conversion. Empty scopes report no matching records.

## Provisional permissions

An account without a row in `private.ai_access` defaults to Free. A database administrator can set a tier or disable sends for a user. Only trusted database administration can change these settings. There is no payment processing or automatic paid entitlement.

| Tier | Requests per UTC calendar month | Accepted attempts per rolling minute |
| --- | ---: | ---: |
| Free | 5 | 10 |
| Pro | 50 | 10 |
| Premium | 150 | 10 |

Edit `private.ai_limits.monthly` and `per_minute` for policy changes. Counts belong to the verified user and survive tier changes. A transaction lock serializes reservations across devices. Pending and successful turns consume monthly capacity. Failed attempts release monthly capacity and still count for the minute. An abandoned reservation expires after 60 seconds and is reclaimed on the next reservation. Reusing a request ID returns a conflict. Only one turn per existing conversation can be pending. The displayed usage is a reservation-time snapshot.

## Future OpenAI activation

[Server environment example](../supabase/functions/.env.example) documents the optional local default. Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to the runtime. Never put service credentials or OpenAI secrets in the mobile app, any `EXPO_PUBLIC_*` variable, version control or logs.

A future approved release needs these steps.

1. Review privacy, retention and costs. Prompts and replies are currently stored as plain text in the private local database until account deletion. Decide retention, history deletion, disclosure and consent before sending workspace information to an external provider.
2. Configure `OPENAI_API_KEY` and an approved Responses-compatible `OPENAI_MODEL` as server secrets. Configure spending controls, token accounting and a provider kill switch. An environment change alone cannot enable OpenAI in Phase 01.
3. Add an explicit server-only provider selection path after review. Require the intended environment, an explicit enable flag and valid secrets. Inject the approved transport into `OpenAIProvider`. Keep remote mock mode disabled and reject missing configuration. Review route availability separately.
4. The adapter prepares a Responses POST with bounded output, `store: false`, instructions and topic-specific input. It reads completed assistant text items and rejects empty or incomplete results. Recheck the [Responses API](https://developers.openai.com/api/docs/guides/text), [Supabase function secrets](https://supabase.com/docs/guides/functions/secrets) and [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) before activation.
5. Evaluate financial fidelity, prompt injection, privacy, refusals, costs, cancellation, latency and provider failures with approved test data before exposing the feature. The offline transport fixture only validates request and response handling. No real model performance, quality, safety or billing has been evaluated.

## Verification and implementation report

Verified on the local Windows and Docker environment on 21 December 2026. No cloud migration, release, payment setup, OpenAI credentials or OpenAI inference were used.

| Check | Observed result |
| --- | --- |
| Node test suite with local integration enabled | 78 passed, none skipped. Includes eight AI offline tests and four real local Edge tests. |
| Database regression suite | 172 assertions passed across six pgTAP files, including 18 AI-specific checks. |
| Separate populated migration rehearsal | One test passed, including in-flight signups and retained records. |
| Supabase schema lint and advisors | No schema errors or warning-level findings. Informational notices include unused indexes on new tables and intentionally default-denied access and limits tables. |
| TypeScript, Expo lint, Edge ESLint | Passed. |
| Expo Go Metro | Both iOS and Android bundles returned HTTP 200 with the assistant and local backend. Physical-device interaction was not verified. |

The integration tests sent seven simultaneous requests against one Free account. Five succeeded, two received monthly-limit errors, and five conversations were persisted. Financial fixtures produced USD 21.82 outstanding after line rounding, discount and tax, separate ZAR 2,500.00 outstanding, USD 31.82 in paid revenue and USD 0.30 from two small expenses. These figures are synthetic test expectations, never default answers.

The pre-existing cascade test 004 initially counted unrelated development rows. Its final assertion now uses fixture workspace, project and invoice keys. No existing business records were removed. The local Docker Vector log collector was restarting during verification. Auth, Postgres, the API and Edge runtime passed the checks above. Node reported module-format warnings and the existing React harness emitted non-failing act warnings.

### Reproduce

Keep the local function server running. These PowerShell commands use the local public key from Docker without printing it. The integration harness targets loopback and creates and removes its own synthetic accounts. Without both test variables the four live local Edge tests skip.

```powershell
$env:FRELIO_LOCAL_ANON_KEY = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
$env:FRELIO_TEST_AI = '1'
node --test --test-concurrency=2 tests/*.test.mjs
node --test supabase/tests/upgrade-concurrency.test.mjs
$suites = Get-ChildItem supabase/tests -Filter '*.sql' | ForEach-Object { $_.FullName }
npx.cmd supabase@3.6.0 test db @suites
npx.cmd supabase@3.6.0 db lint --schema public,private --fail-on warning
npx.cmd supabase@3.6.0 db advisors --level warn
npx.cmd tsc --noEmit
npx.cmd expo lint
node node_modules/eslint/bin/eslint.js supabase/functions/assistant --no-cache
```

Run `node --test tests/ai.test.mjs` for the eight offline tests only. Use Node 24 for direct TypeScript imports. The [offline tests](../tests/ai.test.mjs), [local integration tests](../tests/ai-local.test.mjs) and [database tests](../supabase/tests/006_ai_foundation.sql) cover different layers and do not measure AI intelligence.

**Phase 02 readiness** — The development contract, local data access, permissions, conversation storage and failure paths are ready for further work. Live-provider activation and production rollout remain separate decisions. Additional work includes per-workspace time zones, paginated history, a retention policy, approved model evaluation, production monitoring and cost controls.
