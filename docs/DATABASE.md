# Phase 3 database foundation and deployment

**2026-12-15 — [hosted deployment and verification passed](PHASE_3_RECOVERY.md#hosted-deployment-and-verification).** All nine versions are applied locally and on Frelio. Phase 3 is complete.

## Implementation

[Migration history and local commands](../supabase/README.md) · [Regression tests](../supabase/tests/README.md) · [Project status](PROJECT_STATUS.md)

The original seven migration files and their local history are intact. Two new migrations were previewed and applied to the local stack without a reset.

| Version | Scope |
| --- | --- |
| 20261212000100 | Auth provisioning, backfill, `workspaces` and `profiles` |
| 20261212000200 | Workspace-owned `clients` and `projects` |
| 20261212000300 | Project-owned `tasks` and `project_milestones` |
| 20261212000400 | `invoices` and `invoice_items`, including billing details |
| 20261212000500 | `expenses` and optional project association |
| 20261212000600 | `activity_events`, `workspace_preferences` and extended provisioning |
| 20261212000700 | RLS, initial grants, snapshots, timestamps and indexes |
| 20261215191712 | Provisioning reconciliation, composite profile ownership, snapshot and cascade fixes, finite amounts, currency codes, grants and four covering indexes |
| 20261215192204 | Unique covering key for the new profile-owner foreign key |

### Ownership and provisioning

Auth insertion provisions one workspace, profile and preferences row in the same transaction. Migration 8 takes a SHARE lock on `auth.users` before reconciling missing rows. This waits for any earlier signup that could have missed migration 6's preference backfill. New signups can briefly wait during the upgrade. Existing customized rows are preserved.

The profile's `(workspace_id, id)` now references the workspace's `(id, owner_id)`. The profile primary key and unique workspace constraint still enforce one-to-one membership. CLI 3.6.0 emits `isOneToOne: false` for this composite relationship in `src/types/database.generated.ts`. The generated file matches local output. Verify embedded query cardinality in Phase 5.

### Security and relationships

- RLS covers 11 tables with 38 policies. Authenticated users can select and update their own three provisioned rows. Only provisioning creates those rows. Ordinary users have no insert or delete grants on them. The other eight tables have owner-scoped CRUD.
- Neither application role has TRUNCATE, REFERENCES, TRIGGER or MAINTAIN. The anonymous role has no table access or private schema usage. All private functions have fixed catalog-only search paths. Only provisioning runs as definer. No client role can execute trigger functions directly. The authenticated role can execute the invoker ownership and currency checks. The service role can execute the currency check.
- Optional client and project references use composite keys and clear only the relevant ID on parent deletion. The four original composite references and the new profile reference have covering indexes. Unique position indexes for items and milestones remain. Redundant copies were removed.
- Auth hard deletion cascades through a populated workspace. This verifies database behavior only. It does not introduce an account deletion flow. Activity entity IDs are optional historical metadata and cannot establish access.

### Billing and financial values

Invoice creation preserves supplied nonempty snapshot fields and fills gaps from the same-workspace client. Editing the client, resaving an unchanged link, unlinking or deleting the client leaves the snapshot intact. Selecting another client explicitly replaces all five fields. Removing the old client-deletion trigger avoids writing invoices while their workspace is being deleted. Existing snapshots are left as stored. Prior overwritten values cannot be inferred.

Budgets, rates and expense amounts remain `numeric(18,2)`, quantities `numeric(12,3)` and percentages `numeric(5,2)`. Lower bounds plus an upper bound below infinity exclude [non-finite values](https://www.postgresql.org/docs/17/datatype-numeric.html). Percentage checks already bound values to 0–100. PostgreSQL rejects infinite inputs at numeric coercion.

The private validator uses [SIX ISO 4217 List One](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml) dated 2026-09-17, excluding XTS (testing) and XXX (no currency). This permits 176 codes. Revisit the list when SIX publishes changes. Code validation does not implement currency-specific minor-unit rounding. The frontend's six supported currencies and AsyncStorage remain unchanged. Review minor units, JavaScript decimal handling, UUID mapping and nested records before business integration.

Migration 8 revalidates existing rows. Invalid historical codes, non-finite amounts or mismatched ownership stop the upgrade for review. Do not silently convert money, reassign owners or delete data to force a migration through.

## Verification on 2026-12-15

The earlier seven-migration review passed 60 assertions but exposed gaps in manual checks. The following results are from the corrected nine-migration local stack on PostgreSQL 17.12 with CLI 3.6.0.

| Check | Actual result |
| --- | --- |
| Local migration history | 9/9 matched. Hashes of the first seven files were unchanged. |
| Five pgTAP suites | 154/154 passed, including the previously failing populated Auth cascade, original billing details, actual cross-user writes and all-table anonymous denial. |
| Separate populated upgrade test | 1/1 passed. All migrations ran against a scratch database with a minimal Auth schema. Concurrent sessions demonstrated that the upgrade waited for a signup and reconciled preferences. Existing invoice, customized profile and preferences survived. |
| Local security advisor and schema lint | No security findings at severity info. No schema warnings or errors in public or private. |
| Local performance advisor | No uncovered foreign keys. One [unused index](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) notice for `invoices_workspace_client_idx`. Retained to cover the client FK. |
| Generated types | Match after line ending and outer whitespace normalization. |
| Cleanup | Zero local Auth users and workspaces before and after testing. No scratch database remained. |

Local Vector logging repeatedly restarted during verification. The database remained available. These checks do not demonstrate hosted recovery, hosted permissions or production Auth behavior.

## Earlier hosted inspection (read-only, before remediation)

The following observations are historical. This remediation pass was local only. Recheck the target before any deployment.

The app's configured hostname and the Supabase project both identify **Frelio** (`emdhhidnfpmkwuswinnn`, eu-west-1, healthy, Free plan). Read-only inspection found the following on 2026-12-15.

- PostgreSQL 17.12 matches local and supports the column-specific `ON DELETE SET NULL` clauses. `pgcrypto` is installed in `extensions`. The `postgres` role has public schema creation and Auth trigger and reference privileges.
- Zero public relations, types or functions. No `private` schema, custom Auth user triggers, migration history table or recorded migrations. No name collisions detected. No hosted application policies exist to validate yet.
- One Auth user, zero anonymous and zero soft-deleted. Expect one workspace, profile and preference set at this count. Recount before deployment. Public Auth settings reported anonymous sign-ins disabled, email enabled and automatic email confirmation disabled. [Anonymous sign-ins use the authenticated role](https://supabase.com/docs/guides/auth/auth-anonymous) if enabled later.
- The hosted security advisor reported [leaked-password protection disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Record the decision for Phase 4. No Auth settings were changed.
- During the original review, the connector could not list backups. A subsequent encrypted logical backup was successfully restored locally. Managed PITR remains unverified. Check the [project backup dashboard](https://supabase.com/dashboard/project/emdhhidnfpmkwuswinnn/database/backups/scheduled) and verify Data API exposure manually. Provider configuration, redirects, SMTP delivery and on-device Auth flows remain Phase 4 work.

## Deployment runbook

This runbook records the approved release procedure. The nine migrations have already been applied. Any future release needs a fresh baseline, backup and approval. CLI 3.6.0 defaults to local, so the hosted target is explicit. Keep credentials out of arguments, source files and logs.

### 1. Recheck the proposed release

Review the SQL diff, release commit, [nine-file migration list](../supabase/README.md) and latest local checks. With the previously empty target, expect all nine migrations in order. On a partially migrated target, reconcile the history before proceeding. Confirm the migration role can acquire a SHARE lock on Auth users and that existing data meets the local constraints described above.

Protect access throughout the maintenance window. The original files introduce tables and grants before migrations 7 and 8 finish securing them. Keep API access restricted and writers paused until the final permissions and backfill have been verified.

```powershell
npx supabase@3.6.0 --version
npx supabase@3.6.0 login
npx supabase@3.6.0 link --project-ref emdhhidnfpmkwuswinnn
npx supabase@3.6.0 migration list --remote=emdhhidnfpmkwuswinnn
npx supabase@3.6.0 db push --remote=emdhhidnfpmkwuswinnn --dry-run --skip-vault
```

Compare the preview with the reviewed versions in order. Investigate any unexpected entry, changed object, new trigger or history drift. A dry run lists pending migrations without exercising their SQL. Do not force missing history or include seed data, custom roles or Vault updates.

### 2. Recheck recovery before approval

Follow [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups) for the Free plan. Do not assume managed daily backups or PITR. Use an access-controlled encrypted location outside the checkout and cloud-synced folders. The [tested logical backup](PHASE_3_RECOVERY.md) includes role metadata, managed schema and data, internal histories and supplemental default grants. The standard dump commands below alone missed default grants during rehearsal. If refreshing the backup, stream into encryption or work only on a restricted encrypted volume, include the supplemental metadata and repeat the full comparison. Treat Auth data as sensitive.

```powershell
$backup = New-Item -ItemType Directory -Path (Join-Path $env:LOCALAPPDATA ("Frelio-" + (Get-Date -Format yyyyMMdd-HHmmss)))
npx supabase@3.6.0 db dump --remote=emdhhidnfpmkwuswinnn --role-only --file "$($backup.FullName)\roles.sql"
npx supabase@3.6.0 db dump --remote=emdhhidnfpmkwuswinnn --file "$($backup.FullName)\schema.sql"
npx supabase@3.6.0 db dump --remote=emdhhidnfpmkwuswinnn --data-only --use-copy --exclude storage.buckets_vectors --exclude storage.vector_indexes --file "$($backup.FullName)\data.sql"
```

Record the UTC cutoff and existing migration history separately. Keep writes paused across exports and deployment. Rehearse [restoration into an isolated Supabase environment](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Confirm the Auth users and identities, roles, custom schema, triggers and counts can be recovered. Capture configuration and Storage objects separately if present. Stop if coverage or restoration cannot be demonstrated.

### 3. Stop for explicit developer approval

Obtain approval for the exact target, reviewed migration list, backup evidence and maintenance window. Repeat the history and preview checks if anything changes. Only after approval, run the following interactively and verify the confirmation prompt.

```powershell
npx supabase@3.6.0 db push --remote=emdhhidnfpmkwuswinnn --skip-vault
```

### 4. Verify and recover

```powershell
npx supabase@3.6.0 migration list --remote=emdhhidnfpmkwuswinnn
npx supabase@3.6.0 issues --remote=emdhhidnfpmkwuswinnn --type security --severity info
```

Verify the 11 tables, RLS and least-privilege grants, private functions and enabled provisioning trigger. Compare the following aggregate against the preflight count. Expect zero incomplete users. Verify policies with isolated non-production fixtures and never run the behavior suite on the hosted project.

```sql
select count(*) as auth_users,
       count(*) filter (where w.id is null or p.id is null or q.workspace_id is null) as incomplete
from auth.users u
left join public.workspaces w on w.owner_id = u.id
left join public.profiles p on p.id = u.id and p.workspace_id = w.id
left join public.workspace_preferences q on q.workspace_id = w.id;
```

If any step fails, keep writes paused, preserve the error and inspect actual objects and history. Earlier migrations may have committed. Contain any exposed tables or broken signup trigger through an approved emergency change. Prefer a reviewed forward correction, rehearsed locally. If recovery is necessary, restore to an isolated target first, reconcile changes since the cutoff and obtain separate approval for cutover or in-place restore. Recheck identity, history, backfill, privileges and security before reopening writes. Never reset hosted data, delete Auth users, drop schemas or edit migration history as a rollback shortcut.
