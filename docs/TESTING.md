# Testing Audit

## Current automated coverage

The three tests in `tests/ledger.test.mjs` cover invoice cent rounding, discount/tax totals, revenue/expense period series, currency filtering, overdue status, date validation and task progress. Five [database suites](../supabase/tests/README.md) cover 154 pgTAP assertions. A separate Node test exercises concurrent signup during a populated database upgrade. See the [Phase 3 review](DATABASE.md) for current results.

Historical baseline from 2026-12-12

- TypeScript: passed with `npx tsc --noEmit`.
- Lint: passed with `npx expo lint`.
- Unit tests: 3 passed with `node --test tests/ledger.test.mjs`.
- Expo Doctor: 19/20 checks passed; dependency version alignment failed.

There is no test script in `package.json`, component test setup, navigation test, on-device Auth test, app-to-Supabase integration test, persistence test, E2E test or coverage threshold/report.

## High-priority missing coverage

1. Auth: sign-up confirmation, resend, sign-in rejection, recovery, callback variants, malformed links, session restoration, sign-out, and account switching.
2. Workspace: AsyncStorage load/save failures, corrupted JSON, user isolation, restart persistence, mode switching, and destructive account-switch behavior.
3. Domain workflows: create/edit/delete for every record type, client/project/invoice referential behavior, invoice status transitions, and validation.
4. Navigation: protected routes, callback routing, recovery routing, deep links, and back behavior on Android/iOS/web.
5. Accessibility and responsive layout on narrow mobile screens plus web/large-screen tab placement.
6. [Local recovery and read-only hosted verification](PHASE_3_RECOVERY.md#hosted-deployment-and-verification) passed. App-to-database integration tests belong to Phase 5. Offline conflicts and sync retries belong to Phase 6.

## Exit standard for future work

Every milestone should add tests for new behavior, keep lint/typecheck/unit tests green, document manual device coverage, and report known untested paths. Auth and deep-link acceptance cannot be marked complete from static checks alone.

