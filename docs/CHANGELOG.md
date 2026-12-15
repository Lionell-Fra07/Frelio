# Changelog

## 2026-12-15 — Phase 3 hosted deployment verified

- The approved push applied all nine rehearsed migrations once. Read-only checks confirmed 11 RLS-enabled tables, 38 policies and intended grants.
- The existing Auth user and identity were preserved. One profile, workspace and preferences row were linked correctly. The hosted security advisor returned only the previously recorded Auth warning.
- [Deployment evidence](PHASE_3_RECOVERY.md#hosted-deployment-and-verification) records the protected window and pre-deployment archive. Phase 4 remains for the next session.

## 2026-12-15 — Phase 3 local remediation

- Preserved seven original migrations and applied two local corrections for ownership, backfill, cascade deletion, billing snapshots, financial validation, permissions and foreign key indexes.
- Refreshed the generated relationship types and added regression coverage. All 154 pgTAP assertions and the populated concurrency test passed. Local security advisor and schema lint were clean.
- The remediation pass made no hosted changes, frontend changes, record import or database reset. Deployment followed in a separate approved window.

## 2026-12-13 — Local database foundation validated

- Fixed workspace, profile, and preference deletion permissions for ordinary authenticated users.
- Added ISO 4217 currency validation, flexible payment terms (0–3650 days), and nonrestrictive expense category validation.
- Added executable two-user RLS, anonymous-access, ownership, relationship, snapshot, cascade, and precision tests.
- Applied all seven migrations to a disposable local Supabase stack and generated `src/types/database.generated.ts`.
- Catalog tests (28), behavior tests (32), and local security issue scan passed.
- No remote database, Auth users, credentials, or application records were changed.

## 2026-12-12 — Database foundation prepared

- Added seven dependency-ordered local Supabase migrations for profiles, workspaces, clients, projects, tasks, milestones, invoices, invoice items, expenses, activity, preferences, indexes, provisioning, and RLS.
- Added a read-only catalog test and a documented two-user isolation test plan under `supabase/tests/`.
- Added local migration execution notes under `supabase/README.md`.
- No remote migration, SQL mutation, frontend change, or AsyncStorage migration was performed.

## 2026-12-12 — Repository audit

- Added the project audit documentation set under `docs/`.
- Recorded the current Expo SDK 58 architecture, route map, feature status, authentication behavior, database absence, test baseline, risks, roadmap, and manual verification gates.
- No application functionality, database migration, or production configuration was modified by the audit.

## Prior repository state

- Latest repository commit: `Database integration` (`9a8fc6b`).
- Current working tree includes uncommitted authentication, callback, workspace-default, and related documentation changes. See `docs/PROJECT_STATUS.md` for the audit boundary.

