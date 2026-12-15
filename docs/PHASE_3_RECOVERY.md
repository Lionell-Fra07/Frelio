# Phase 3 recovery rehearsal · 2026-12-15

**Phase 3 closed after [hosted verification](#hosted-deployment-and-verification).** The initial rehearsal applied SQL only inside an isolated local PostgreSQL instance. The developer subsequently approved a single hosted push of the nine files listed below.

## Hosted baseline and cutoff

Frelio's configured project and the active hosted project matched `emdhhidnfpmkwuswinnn` on PostgreSQL 17.12. All times below are UTC on 2026-12-15.

| Hosted measure | Prior baseline | 19:28:50 inspection | 19:38:37 after final preview |
| --- | ---: | ---: | ---: |
| Recorded application migrations | 0 | 0 | 0 |
| Public application tables | 0 | 0 | 0 |
| Auth users | 1 | 1 | 1 |

No drift. The hosted migration history was empty and its table was absent. The verified logical backup cutoff was **19:33:17.589982 UTC**. Full-row fingerprints and counts for all 37 tables matched across the export window from 19:31:46.640926 through the cutoff. This is a verified logical export boundary. Managed point-in-time recovery was not used.

## Backup and restore evidence

The complete archive and offline recovery instructions are in the restricted local recovery directory outside Git and OneDrive. The archive uses AES-256-GCM with a per-archive key protected by Windows DPAPI for the current Windows profile. Keep that profile available for recovery. Portability to another machine was not tested.

A first restore found 48 missing default privileges in the standard export. The completed archive includes the supplemental default ACLs. A second restore started from that single archive on a fresh PostgreSQL 17.12 instance. Docker networking and container logging were disabled. The database ran on temporary memory-backed storage. The following comparisons passed **before** any pending Frelio SQL was applied.

| Control | Result |
| --- | --- |
| Migration and application baseline | Empty migration history and zero public tables |
| Role attributes and memberships | 14 role definitions and 21 memberships matched, excluding the isolated restore administrator. No platform login passwords were required. |
| Permissions | 27 schema, 830 relation, 59 function and 144 default privilege entries matched. No column-specific privileges were present on the source. |
| Schema | Matched public, Auth and Storage definitions, including 366 columns, 136 constraints, 139 indexes, 28 functions, 29 enum entries, 11 triggers and policy state. |
| Data | Counts and SHA-256 fingerprints of ordered full rows matched for 27 Auth and 10 Storage tables, including the existing user, identity, sessions and service migration histories. Sequence state also matched during the initial restore. |

The comparison used aggregate results only in this report. The database backup does not reproduce hosted service configuration, signing secrets or external Storage files. The hosted object count was zero. No hosted Auth API or sign-in test was run.

## Rehearsal results

- All nine files ran in order as the database `postgres` role, each in a local transaction. All 11 application tables had RLS enabled.
- The original Auth data matched the cutoff fingerprints both after migration and after testing. The single existing account had exactly one profile, one owned workspace and one matching preferences row. Profile metadata, default currency, appearance and reminder defaults matched.
- The five pgTAP suites passed **154/154** on the restored copy (28 + 42 + 39 + 18 + 27). Suites 002 and 004 now scope provisioning and cascade counts to their synthetic fixtures. The original restored account remained present throughout the tests.
- The ordinary disposable stack also passed 154/154. The separate overlapping-registration test passed 1/1 using its own synthetic Auth database. TypeScript passed. Expo lint reported two pre-existing unused imports.
- The temporary restore container was removed after final data verification. The encrypted archive was retained.

### Why the policy count changed

The rehearsal measured 41 policies after migration 7 and 38 after migration 8. Migration 8 removed exactly `workspaces_insert_own`, `profiles_insert_own` and `preferences_insert_own`. The Auth provisioning trigger and administrative backfill own creation. Ordinary authenticated users retain owner-scoped SELECT and UPDATE, with no direct INSERT or DELETE grants for these three tables.

[Suite 003](../supabase/tests/003_privileges_and_indexes.sql) checks effective grants, private helpers and anonymous denial. [Suite 002](../supabase/tests/002_two_user_rls_and_integrity.sql) checks provisioning, visibility, ownership and blocked deletes. [Suite 004](../supabase/tests/004_billing_and_auth_cascade.sql) checks the owner foreign key and populated Auth cascade. Three additional rollback-only authenticated INSERT probes on the restored copy all returned the expected permission error (SQLSTATE 42501).

## Hosted preview

Installed CLI 3.6.0 syntax was checked with `db push --help`. The explicit project reference avoided linking the checkout. The final dry run matched the earlier preview and the ordered filenames executed locally. SHA-256 comparison confirmed the tested SQL files remained unchanged.

```powershell
npx supabase@3.6.0 migration list --remote=emdhhidnfpmkwuswinnn
npx supabase@3.6.0 db push --remote=emdhhidnfpmkwuswinnn --dry-run --skip-vault
```

1. `20261212000100_profiles_and_workspaces.sql`
2. `20261212000200_clients_and_projects.sql`
3. `20261212000300_tasks_and_milestones.sql`
4. `20261212000400_invoices_and_items.sql`
5. `20261212000500_expenses.sql`
6. `20261212000600_activity_and_preferences.sql`
7. `20261212000700_indexes_security_and_triggers.sql`
8. `20261215191712_harden_workspace_foundation.sql`
9. `20261215192204_cover_profile_owner_reference.sql`

Nine pending migrations, zero seed files and zero role files. Vault updates were skipped. The preview enumerated files. Execution was verified only on the isolated copy.

## Hosted deployment and verification

On 2026-12-15, the configured project, Supabase project details and CLI target all matched `emdhhidnfpmkwuswinnn`. The developer authorized the exact nine-file release for this maintenance window.

| UTC | Evidence |
| --- | --- |
| 19:46:10 | Protected window confirmed. A transaction held an advisory lock, share locks on identities, sessions, refresh tokens and one-time tokens, and row locks protecting the existing Auth user. No competing writers or active API clients were observed. |
| 19:46:13 | Hosted state still had zero migrations and public tables, one Auth user and one identity. The archive decrypted under the current Windows profile. All 37 table fingerprints, schema, privileges, persistent roles, memberships and sequence state matched the cutoff. No refresh was needed. |
| 19:46:21 | Database clock at the final lock and writer check. The preview matched the ordered nine files, with unchanged SHA-256 hashes, no roles or seeds and Vault skipped. |
| 19:46:20–19:46:40 | CLI host clock for the single approved push, exit code 0. The database and CLI host clocks differed slightly. |
| 19:46:46–19:46:53 | Read-only post-deployment checks confirmed provisioning, grants, RLS and unchanged Auth and Storage data. |
| 19:47:05 | The guard transaction exited successfully and released the locks. |
| 19:47:26 | Confirmed the guard was gone. Hosted history still matched all nine local versions. |

The window used targeted database locks and writer checks. Auth settings and project availability were unchanged. The deployment ran once without a retry, repair, reset or restore.

- All nine hosted versions and migration names matched the list above. All 11 expected tables enabled RLS. All 38 policy names, commands and target tables matched. Each update policy had both visibility and write checks.
- The original Auth user and identity matched the backup's full-row fingerprints and remained linked. The account had exactly one matching profile, owned workspace and preferences record with the intended defaults. The provisioning trigger was enabled.
- Anonymous access was denied on all 11 tables. Authenticated users had SELECT and UPDATE on the three provisioned tables and CRUD on the other eight, subject to RLS. No excess table privileges, public grants or authenticated grant options were found. All five private functions passed the permission and search-path checks.
- Hosted security advisor returned one existing warning for [disabled leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). There were no new findings. No behavioral fixtures were run against hosted data.

The retained encrypted archive represents the **pre-deployment** state and requires the original Windows profile. Future changes need a current recovery point.
