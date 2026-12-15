# Frelio Supabase foundation

Phase 3 is complete. All nine migrations were [deployed and verified](../docs/PHASE_3_RECOVERY.md#hosted-deployment-and-verification) on 2026-12-15. The commands below are for local testing only.

## Migration order

1. `20261212000100_profiles_and_workspaces.sql`
2. `20261212000200_clients_and_projects.sql`
3. `20261212000300_tasks_and_milestones.sql`
4. `20261212000400_invoices_and_items.sql`
5. `20261212000500_expenses.sql`
6. `20261212000600_activity_and_preferences.sql`
7. `20261212000700_indexes_security_and_triggers.sql`
8. `20261215191712_harden_workspace_foundation.sql`
9. `20261215192204_cover_profile_owner_reference.sql`

The first seven files are unchanged. Migration 8 reconciles missing provisioning rows, enforces ownership, fixes linked deletion and snapshots, restricts grants, validates financial data and indexes the original four composite references. Migration 9 covers the new profile-owner key.

## Local verification

Use the running disposable Frelio stack with no existing Auth users. Supabase CLI 3.6.0 defaults to local. Confirm the loopback target, then review the pending files before applying anything. Stop for any unexpected target, migration or invalid existing data. Do not reset the database or add `--remote`.

```sh
npx supabase@3.6.0 migration list
npx supabase@3.6.0 db push --dry-run --skip-vault
npx supabase@3.6.0 migration up
npx supabase@3.6.0 migration list
npx supabase@3.6.0 test db supabase/tests/001_foundation_catalog.sql supabase/tests/002_two_user_rls_and_integrity.sql supabase/tests/003_privileges_and_indexes.sql supabase/tests/004_billing_and_auth_cascade.sql supabase/tests/005_financial_integrity.sql
node --test supabase/tests/upgrade-concurrency.test.mjs
npx supabase@3.6.0 issues --type security --severity info --fail-on info
npx supabase@3.6.0 issues --type performance --severity info
npx supabase@3.6.0 db lint --schema public,private --fail-on warning
npx supabase@3.6.0 gen types typescript
```

Compare the generated output with `src/types/database.generated.ts`. The [test guide](tests/README.md) describes fixture isolation. The app continues to use AsyncStorage for business records. Phase 5 will need to map device IDs to database UUIDs.
