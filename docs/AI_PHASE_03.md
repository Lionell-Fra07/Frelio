# Frelio AI Phase 03 · Advanced workspace intelligence

Local development report · 21 December 2026

## 1. Starting point

The existing Expo SDK 58 app already had an authenticated Supabase workspace, linked clients, projects, milestones and tasks, a decimal invoice ledger, expense records and personal workspace ownership. Phase 01 and 02 code supplied the local Edge handler, provider interface, mock, disabled OpenAI adapter, atomic quota reservations, saved conversations, history, private welcome mode, and typed response cards. The checkout contained uncommitted work including the earlier AI phases, authentication, Windows Metro and navigation changes. These were retained. The tab order remains Home, Clients, AI, Projects, Finances. Profile & Settings stays on Home.

Before implementation the local run passed 87/87 application tests, 188/188 pgTAP assertions in seven suites and the separate populated upgrade test. TypeScript, Expo lint, Edge lint and both development bundles passed. The audit included ledger rounding and dates, workspace services and account changes, grants and RLS, conversation snapshots, server limits, provider selection, assistant rendering and test fixtures.

## 2. Implementation

The assistant now uses the following path for workspace reports.

1. The app checks the expected user and the Edge Function verifies the session, then uses the existing ownership and request accounting flow. Only the user's question participates in deterministic intent matching.
2. The registry resolves one allowlisted read. PostgreSQL checks the account, workspace, conversation, reservation where applicable and feature permission. It returns the necessary groups of fields in one consistent snapshot.
3. The provider-independent engine checks record shapes, resolves references, calculates figures and ranks findings. It produces a shared, validated `Report` containing a date, period, scope, note and typed rows. Rows can carry amounts, comparisons, percentages, record references or an insight.
4. Chat passes a bounded presentation of those results to the mock. The immutable report snapshot accompanies the saved answer. Direct reports skip the provider, conversation writes and monthly allowance. The mobile client validates report data and renders it with existing theme, motion, panel and navigation components.

Existing simple prompts can still use Phase 02 summaries. New questions can draw on the latest assistant scope in the same conversation. Regeneration uses the source turn. Both use fresh workspace data and check current access. Names are matched against current records, with clarification for duplicates or missing required context. Exact names in double quotes are useful for disambiguation. A deleted reference cannot authorize another record. Earlier answers keep their original snapshots.

## 3. Capabilities

- **Workspace and clients** – See counts, linked Active projects, unfinished work, approaching deadlines, client project details, balances, late payments, receipt rankings and shares by currency. Active means at least one project with Active status. No interaction history or profitability is inferred.
- **Projects** – See status, completed and open task counts, percentage, milestones, late work, upcoming deadlines, review reasons and budget remaining after linked expenses. Completed status gives 100%. Other projects use the existing rounded completed-task ratio, or zero without tasks. Milestones are shown separately.
- **Tasks** – See today's work, upcoming and late items, high-priority and completed items, grouping by project, workload counts and suggested order. The project link opens the parent record. A week plan looks ahead seven days. Daily and weekly productivity use current marks against due dates because there is no completion timestamp.
- **Finances** – See issued invoices, recorded payments, current outstanding and overdue balances, expenses by category, client contributions, net estimates, changes, up to six monthly trend periods, ISO date ranges and single-currency filters.
- **Welcome and briefings** – The welcome screen uses verified counts to suggest questions, with a generic starting point for empty workspaces. Eligible accounts can see the first business insight without asking a question. Private welcome mode suppresses that preview. A failed preview falls back to counts. Daily briefing and Business insights open directly. All topics reveals weekly and monthly reports. No scheduler or notifications were added.
- **Daily** – Open tasks due today, overdue work, approaching deadlines, a project to review, invoice reminders and a suggested focus.
- **Weekly** – Current Monday through Sunday, tasks marked done with due dates in that week, open work, upcoming projects, cash received and expenses through today, outstanding balances and suggested focus.
- **Monthly** – Invoice performance, receipts and expenses against the previous month, outstanding balances, selected client contributions, project progress and insights. Briefings are highlights, with totals computed before selecting examples.
- **Cards and actions** – Reports distinguish facts, reasons and suggested actions. Row links require a matching current synced client, project or invoice. Missing, stale or unmatched records do not get a shortcut. No AI actions edit business records.

## 4. Registered tools

The [registry](../supabase/functions/assistant/intelligence/registry.ts) defines 26 read-only tools. Each descriptor has a purpose, strict object schema, required keys with nullable optional values, and no additional properties. Tool-specific inputs support UUIDs, recognized currencies, expense categories, date pairs and allowed filters. Server validation is repeated at execution. Account, workspace, SQL and privilege selection are outside the schema. The common [output contract](../supabase/functions/_shared/report.ts) is shared with the app. The minimum tiers below reflect the local seed.

| Tool | Minimum tier | Purpose |
| --- | --- | --- |
| `get_workspace_summary` | Free | Summarize workspace counts and recorded balances |
| `get_client_summary` | Pro | Count clients and summarize open work and deadlines |
| `get_client_revenue` | Pro | Rank recorded receipts and shares by client |
| `get_client_outstanding_invoices` | Pro | Group unpaid or late balances by client |
| `get_project_summary` | Pro | Review milestones, tasks and spending against budget |
| `get_project_progress` | Free | Show completion by project |
| `get_project_risks` | Pro | Explain deadline and milestone risks |
| `get_overdue_tasks` | Free | List open tasks past their due date |
| `get_upcoming_tasks` | Free | List scheduled tasks by due date |
| `get_tasks` | Free | List completed, high priority or grouped tasks |
| `get_task_priorities` | Premium | Suggest a task order with supporting priorities and dates |
| `get_upcoming_deadlines` | Free | List pending project and task deadlines |
| `get_invoice_summary` | Free | Separate issued, paid, pending and overdue invoices |
| `get_outstanding_invoices` | Free | List unpaid sent invoices |
| `get_overdue_invoices` | Free | List late sent invoices |
| `get_revenue_summary` | Free | Sum paid invoices by payment date |
| `compare_revenue_periods` | Pro | Compare receipts with the preceding period |
| `get_expense_summary` | Free | Sum recorded expenses by date |
| `get_expense_breakdown` | Pro | Rank expense categories within each currency |
| `compare_expense_periods` | Pro | Compare expenses with the preceding period |
| `get_net_income_summary` | Free | Estimate recorded receipts less expenses |
| `get_financial_trends` | Premium | Show monthly recorded payments and expenses |
| `get_business_insights` | Pro | Explain current business signals and possible next steps |
| `get_daily_briefing` | Free | Review today’s tasks and pending deadlines |
| `get_weekly_briefing` | Pro | Review the current Monday to Sunday week |
| `get_monthly_summary` | Premium | Review monthly financial performance and workspace activity |

The internal selectors `resume` and `compare` resolve prior scope in SQL. They are neither public tool names nor model capabilities. The app can explicitly request only the four direct reports. General model-driven tool selection has not been enabled.

## 5. Explainable rules

[Work rules](../supabase/functions/assistant/intelligence/work.ts) hold the configurable horizon, urgency, overlap, expense increase and concentration thresholds. [Briefings](../supabase/functions/assistant/intelligence/briefings.ts) assemble the evidence and suggestions. An insight combines a type, title, description, severity, supporting evidence, period, reason, next step and a relevant record link when available. Repeated records are grouped by signal. Currency-specific signals remain separate. Empty data can produce no insights.

| Signal | Trigger |
| --- | --- |
| Overdue invoices | Sent invoice due before today. Show the count and earliest due example. |
| Invoices due soon | Sent invoice due today through six days ahead. |
| High-priority tasks overdue | High-priority open task with a past due date on an unfinished project. |
| Incomplete milestones | Unfinished project with fewer completed than total milestones. |
| Project due soon | Unfinished project due inside the seven-day window. |
| Overlapping deadlines | At least two upcoming tasks or projects on the same day. Show the busiest such date, earliest on a tie. This measures overlap only. |
| Recorded revenue change | Nonzero percentage movement in receipts against the equivalent elapsed part of last month, capped at that month's end. |
| Expense increase | At least 25% higher recorded expense against the same elapsed comparison. |
| Client concentration | The leading linked client represents at least 50% of this month's recorded receipts in that currency. |

Percentage rules use the displayed one-decimal rates. Zero baselines suppress change signals. Project health lists unfinished projects with a past or approaching deadline, late tasks, incomplete milestones or an overdue milestone. Ordering adds 1 for a reason, 8 for a past project deadline, 4 for late tasks and 2 for a deadline at most three days away or already past. The UI explains contributing facts. These are review cues, without probability or prediction. Task ordering uses overdue, today, other upcoming work and remaining work, then priority, due date and ID. No hours, dependencies or capacity estimates are invented.

## 6. Financial methodology

- PostgreSQL uses exact numeric arithmetic in `private.ai_bills`. Round quantity times rate to cents for each line, sum the lines, subtract the rounded percentage discount, then add rounded percentage tax on the discounted base. Both new and earlier invoice summaries use this function. Validated decimal strings become integer cents in the Edge engine. Totals remain decimal strings in the mobile response.
- Issued amounts use the issue date of Sent and Paid invoices. Drafts are excluded. Recorded receipts require Paid status and `paid_on` in the period. Outstanding is the full Sent balance, including the subset due before today. Due today is still on time. Explicit invoice issue ranges narrow the open invoices. There is no partial-payment ledger or reconstruction of historical open balances.
- Expenses use the expense date. Estimated net recorded income subtracts expenses from recorded receipts per currency. It excludes unrecorded costs and accruals and cannot establish accounting profit. Project budgets use expenses linked to that project through today, with a warning for currencies excluded from the budget comparison.
- USD, ZAR, EUR, GBP, CAD and AUD are kept separate. There is no FX conversion. Client shares use receipts in the same period and currency. Unassigned receipts remain in the denominator and are shown separately. Client rankings default to all recorded payments through today unless a scope is selected.
- Business dates use Africa/Johannesburg. Default financial summaries use the first of the month through today. ISO ranges are inclusive, no more than 366 days apart and end no later than today. A comparison starting on the first within a single month uses the preceding calendar month in full. Other comparisons use the immediately preceding interval of equal length. Both periods are identified. Proactive changes use matched elapsed periods as described above.
- Change equals current minus prior. Percent change divides that difference by the prior total and rounds to one decimal. A zero prior has no percentage. Missing data yields an empty state or insufficient baseline. Input overflow or incomplete retrieval fails the report before any totals are displayed.

## 7. Entitlements and allowances

| Local tier | Chat requests per UTC month | Direct reports available |
| --- | ---: | --- |
| Free | 5 | Daily |
| Pro | 50 | Daily, insights and weekly |
| Premium | 150 | All four, including monthly |

These are provisional. Database administrators control feature membership through `private.ai_catalog.tiers`, direct access through its direct flag and the Edge allowlist, quotas through `private.ai_limits`, and overrides or disablement through `private.ai_access`. There is no client-facing grant operation or price. The app exposes plan information when access is denied. A successful simulated turn consumes one request regardless of the number of facts used. Failed reservations release monthly capacity but attempts can count toward burst limits. Existing replay protection, pending leases of 60 seconds, and the default ten chat attempts per minute remain. Opening a direct report or automatic welcome preview consumes zero monthly requests even when the chat allowance is exhausted. A separate per-account, per-worker guard permits 30 direct calls per minute.

## 8. Phase 03 files

Paths are relative to the repository root. Earlier phase files may still appear untracked in Git.

| Change | Paths |
| --- | --- |
| Added contracts and engine | `supabase/functions/_shared/report.ts`, `supabase/functions/assistant/intelligence/data.ts`, `registry.ts`, `intent.ts`, `finance.ts`, `work.ts`, `briefings.ts` in that intelligence directory |
| Added database and tests | `supabase/migrations/20261221012518_workspace_intelligence.sql`, `supabase/tests/008_workspace_intelligence.sql`, `tests/intelligence.test.mjs` |
| Added documentation | `docs/AI_PHASE_03.md` |
| Updated backend | `supabase/functions/assistant/handler.ts`, `supabase/functions/assistant/providers.ts`, `src/types/database.generated.ts` |
| Updated app | `src/app/(tabs)/assistant.tsx`, `src/services/ai.ts`, `src/services/use-assistant.ts`, `src/components/assistant/BusinessResponse.tsx`, `src/components/assistant/Library.tsx` |
| Updated regression coverage | `tests/ai.test.mjs`, `tests/ai-local.test.mjs`, `supabase/tests/006_ai_foundation.sql`, `supabase/tests/README.md` |

## 9. Migration and data preservation

The [new migration](../supabase/migrations/20261221012518_workspace_intelligence.sql) was applied only to the populated local Docker database after checking pending migrations. The before and after checks retained two workspaces, two invoices, two AI usage rows and four messages. No reset or edit to a previously applied migration was needed.

- Adds the private RLS-enabled policy catalog with service-role SELECT only. Its section codes select clients, projects with grouped milestones, tasks, invoices or expenses.
- Adds the common invoice calculation and replaces the existing facts function in place to reuse it. Existing AI history and app tables remain in place.
- Adds stable, security-invoker `public.ai_intel` with a fixed search path. Execution is revoked from public, anonymous and authenticated roles and granted only to the server service role. It checks ownership and plan before reading scoped sections. The new RPC is read-only.
- Regenerated TypeScript database types from local Supabase. The older RLS test now verifies all six named AI tables, including the new catalog, instead of relying on a count of five.

## 10. Security and privacy

The local Edge entry point verifies the bearer token with Supabase Auth. It derives the caller identity server-side. The mobile service pins the session before invoking and rechecks after completion. Account changes abort or discard old responses. Server checks bind conversation, workspace, source turn and pending usage to that account. Cross-user requests, anonymous requests, direct RPC access by ordinary accounts, forged permissions, replays and unauthorized tools are tested. History retains the existing privacy and deletion controls.

Workspace labels are untrusted display data. Notes, contact details and long descriptions are excluded from the intelligence query. Labels are bounded and control characters removed. A stored instruction cannot choose the registry operation or grant access. The new chat provider input excludes raw tables, row links, scope IDs and previous transcripts. Selected labels and the user's own question can still contain personal information. Errors sent to mobile use fixed codes and safe wording. No extra logging of workspace content or credentials was introduced.

Tests demonstrate local isolation and deterministic handling of instruction-like content. They do not evaluate model susceptibility to prompt injection, hosted secrets, production RLS configuration, provider retention or remote data handling. A future live adapter needs an explicit privacy review and adversarial evaluation.

## 11. Performance and reliability

- One intelligence RPC per report, with workspace predicates, existing relation indexes, grouped line items and milestone aggregates. Related data is grouped in maps instead of per-record calls. There are no background jobs. Previous conversational history remains bounded and paginated.
- The server reads at most 2,001 projected rows per selected section to detect overflow. More than 2,000 rejects the report. Missing sections, duplicate IDs, invalid financial shapes and orphaned tasks are rejected. No partial sums are returned on these failures.
- A maximum of 40 findings and an estimated 4,800-character presentation budget limit results. Truncated lists state the selected count. Chat answers have a separate 6,000-character cap. Request parsing is bounded at 16 KiB. Authentication and individual database calls have four-second deadlines, the provider has eight seconds and the mobile invocation has 25 seconds.
- The direct limiter is in process and resets on worker recycling. SQL aggregation may still scan all qualifying invoice lines and milestones before the result cap. No production-scale performance claim is made. Measure query plans with representative large tenants before raising limits.

## 12. Automated coverage

- **34 intelligence tests** – Each of the 26 registered tools is exercised against populated and empty fixtures with strict schemas, unauthorized inputs and entitlement failures. Additional cases cover payment dates, expense categories, decimal totals, negative net amounts, trends, zero denominators, currency separation, client ranking, ambiguity, project and task ordering, completed work, rejection of unsupported cancelled status, all nine insight types, incomplete data and contextual filtering.
- **Three new local Edge integration tests** – Real local Auth, Postgres and Edge calls check direct versus charged requests, denials, expiration, cross-account isolation, milestones, duplicate names, stored instruction text, history and a four-turn revenue workflow. The latter starts with month-to-date receipts, compares against last month, narrows to ZAR, then identifies contributing clients. The test verifies four successful requests and an unchanged saved comparison.
- **Four additional app and handler tests** – Direct report navigation and stale-link suppression, draft and quota preservation, structured comparison amounts and insight labels, report throttling and proactive preview isolation. Existing tests also cover delays, errors, provider failures, account changes, quota races, themes, keyboard and Android back behavior. UI tests use component harnesses and controlled service responses.
- **13 new pgTAP assertions** – Check catalog integrity and grants, ownership, reservation requirements, configurable feature access, untrusted user metadata and zero usage/history writes on direct reads.

## 13. Regression results

| Check | Before | Final local result |
| --- | ---: | ---: |
| Node app and integration suite | 87/87 | 128/128, zero skipped |
| Database assertions | 188/188 | 201/201 across eight suites |
| Separate populated upgrade and concurrency test | 1/1 | 1/1 |

An intermediate full rerun received HTTP 502 on the anonymous-access test while the local gateway logged failed connections to the assistant upstream. The unchanged test returned the expected 401 in isolation and passed again in the full suite. No assertion was relaxed. Allow the Edge server to finish restarting after editing function sources.

Reproduce from the repository root in PowerShell with Node 24, Docker Desktop, the migrated local stack and the local function server running. Only use local test accounts. No OpenAI credential is required.

```powershell
$env:FRELIO_LOCAL_ANON_KEY = docker exec supabase_studio_Frelio printenv SUPABASE_ANON_KEY
$env:FRELIO_TEST_AI = '1'
node --test --test-concurrency=2 tests/*.test.mjs
$suites = Get-ChildItem 'supabase/tests' -Filter '*.sql' | ForEach-Object { $_.FullName }
npx.cmd supabase@3.6.0 test db @suites
node --test supabase/tests/upgrade-concurrency.test.mjs
npx.cmd tsc --noEmit
npx.cmd expo lint
node node_modules/eslint/bin/eslint.js supabase/functions --no-cache
```

## 14. Static checks

TypeScript with strict settings, Expo lint and separate Edge Function ESLint all passed. Local database lint passed on the public and private schemas. Local database advisors reported no warning-level findings. These checks cover the local project only.

## 15. Platform bundle verification

Both Expo Go platform manifests and both Metro development bundles returned HTTP 200 for SDK 58 on port 8082. The checks verified the assistant history, regeneration and new direct-report strings plus the local backend address in each bundle. This checks bundling and local configuration. Native rendering and real gestures still require device testing.

## 16. Physical-device checklist

1. Put the phone and laptop on the same trusted Wi-Fi. Keep the local Docker stack running. Use the existing function server or, if stopped, run `npx.cmd supabase@3.6.0 functions serve` in its own terminal. Keep JWT verification enabled.
2. If Metro is already on port 8082, use its QR code. Otherwise run the following command from the project root. The script uses local Auth and overrides Expo environment values only for this process.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
   ```

3. Open the QR code with the iPhone camera or Android Expo Go scanner on an SDK 58-compatible client. Sign in to a personal test account on the local stack. Confirm the AI tab is centered and the mock indication is visible.
4. With an empty account, check the generic welcome and Daily briefing. With synced fixtures, verify welcome suggestions, the private welcome toggle, invoice links and the allowance before and after a direct report. Open All topics for weekly and monthly reports. Use local administrator-provisioned test tiers to check Free denials and Pro and Premium access. No purchase is needed.
5. On Pro or Premium, ask “How much revenue did I earn this month?”, “Compare that to last month”, “Only show ZAR” and “Which clients contributed the most?” in one conversation. Compare with the paid dates and totals on the ledger. Reopen the thread, then regenerate after changing a test record through the normal app. The previously saved answer should remain unchanged.
6. Check similarly named clients, a missing record, overdue tasks, tasks due today and a mixed-currency project. Confirm reasons and suggestions are distinguishable. Test quota exhaustion, offline recovery and leaving the screen mid-request. Sign out and switch accounts while a preview is loading. Check that previous data disappears.
7. Repeat in light and dark modes on small iOS and Android screens. Check safe areas, larger text, screen-reader labels, keyboard dismissal, Android back through report and history panels, and draft preservation across tabs.

## 17. Remaining limitations

- The router supports selected question families and one recent scope. Unfamiliar phrasing and combined filters may require a more specific prompt. Use explicit ISO dates and quote exact record names. Identical names can require differentiating records in the normal app. There is no general language understanding.
- There are no payment installments, FX rates, task completion events, cancelled status, capacity or dependencies in the current data model. Due-date groupings cannot tell when work was actually completed. Budgets use recorded expenses only. Unsynced device data does not participate.
- Reports use bounded sets and selected examples. Very large workspaces require additional aggregation or paging. The direct throttle is local to each worker. Device display, accessibility, production load and hosted infrastructure remain unverified.
- The pre-existing local Vector logging container continues restarting with its Docker source unavailable. Centralized log collection is impaired. Docker daemon settings were left unchanged.
- The catalog and code descriptors must stay aligned when adding tools. Plan descriptions and preview eligibility in the UI reflect the proposed defaults. SQL remains authoritative.

## 18. Cost and development boundaries

No paid API or OpenAI calls were made. No OpenAI key was required. The local-only MockAIProvider remains active and the OpenAI adapter stays disabled. No business-write tools, payment processing, hosted migration, deployment, commit or push were performed. Normal conversation, privacy and usage operations remain available.

## 19. Phase 04 readiness

Ready for local Phase 04 integration work. Reuse the authenticated registry, typed reports, financial engine, immutable snapshots and usage reservation. Before enabling a real provider, review the outbound field allowlist and consent, validate schemas against the chosen model, keep server-side execution and cost limits, test tool selection and injection resistance with adversarial examples, and evaluate factual fidelity against the verified reports. Complete device checks and scale tests before release. The current tests verify deterministic application behavior and do not measure live model intelligence.
