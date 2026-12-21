# Database regression tests

AI Phase 01 adds [suite 006](006_ai_foundation.sql) with 18 assertions for RLS, privileges, quota reservations, failures, month rollover and account deletion. [Suite 007](007_ai_conversations.sql) adds 16 Phase 02 assertions for bounded context, permissions, snapshots and erasure without quota refunds. [Suite 008](008_workspace_intelligence.sql) adds 13 checks for tool grants, direct reporting, isolation and entitlement configuration. All eight suites have 201 assertions. See the [Phase 02 guide](../../docs/AI_PHASE_02.md#verification) for the current commands.

## Phase 3 database regression tests

Run the [local commands](../README.md) from the repository root with Docker and CLI 3.6.0. Use a disposable local stack or an isolated rehearsal copy with no business records. Existing provisioned accounts are supported. Suites 002 and 004 scope setup and cascade counts to their fixtures. They use synthetic records and roll back each transaction. Never point them at a hosted database.

| Suite | Assertions | What it exercises |
| --- | ---: | --- |
| 001 foundation catalog | 28 | Tables, selected columns, policies and Auth trigger |
| 002 two-user RLS and integrity | 42 | Provisioning, cross-user reads, real UPDATE and DELETE, owner changes, parent links, child reparenting, deletion restrictions, financial examples and ordinary cascades |
| 003 privileges and indexes | 39 | RLS and grants on 11 tables, anonymous access denial, function permissions, search paths, five composite FK indexes and two retained unique position indexes |
| 004 billing and Auth cascade | 18 | Privileged owner mismatch, five billing fields, partial input, changed links, renaming, client and project deletion, populated Auth deletion and survival of the other owner |
| 005 financial integrity | 27 | Currency replacements and exclusions, decimal boundaries, NaN and both infinities on six numeric fields |

All 154 assertions passed on the disposable stack and the [isolated recovery copy](../../docs/PHASE_3_RECOVERY.md) on 2026-12-15. The former manual Auth deletion test is automated in suite 004. It confirms the linked graph exists immediately before deletion.

## Populated upgrade and concurrency

`node --test supabase/tests/upgrade-concurrency.test.mjs` passed separately. It uses Docker's local `supabase_db_Frelio` container, creates a uniquely named scratch database with a minimal Auth schema, runs the migration history and removes only that database in cleanup. The local PostgreSQL administrator needs permission to create databases.

The test verifies backfill before migration 1, customized rows before migration 8, a missing workspace, an in-flight registration missing preferences, a registration after the upgrade and an unchanged invoice. It observes the actual lock wait between two sessions. The five pgTAP suites exercise the real local Supabase Auth schema separately. Neither test path covers hosted Auth services or on-device flows.
