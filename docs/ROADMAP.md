# Frelio roadmap

**Phase 3 is complete. Phase 4 is reserved for the next session.** Work proceeds in order. The [project status](PROJECT_STATUS.md) records the current evidence.

| Phase | Focus | Completion criteria |
| --- | --- | --- |
| 1 | Product planning and branding | Establish the product scope, intended users and brand direction. |
| 2 | Core frontend development | Provide the mobile navigation and local workflows for clients, projects, tasks, invoices, expenses, activity and settings. |
| **3** | **Database foundation and deployment** | Completed 2026-12-15 after the [isolated restore and hosted verification](PHASE_3_RECOVERY.md#hosted-deployment-and-verification). |
| 4 | Authentication completion | Verify provider configuration, email delivery, redirects, sign-up, sign-in, recovery, restart, sign-out and account switching on device. Decide session protection and local retention. |
| 5 | Backend and frontend integration | Connect authenticated business operations to the deployed schema. Map local IDs to UUIDs, handle decimal values safely and verify persistence across devices. |
| 6 | Application reliability and synchronization | Exercise offline recovery, retries, conflicts, local persistence and monitoring under failure. |
| 7 | Core feature expansion | Complete invoice export and delivery, payment workflows, reminders, notifications and data export. |
| 8 | Premium UI/UX refinement | Check loading and error states, accessibility, localization, responsiveness and performance on supported devices. |
| 9 | Internal quality assurance | Resolve SDK alignment, run regression, security and device tests, and rehearse release and recovery procedures. |
| 10 | External beta testing | Collect feedback from a controlled cohort, address blocking defects and review beta exit criteria. |
| 11 | Monetization and subscriptions | Verify plans, billing, subscription transitions, webhooks and server-enforced entitlements. |
| 12 | Production launch | Approve signed builds, store listings, legal documents, support, monitoring, rollout and rollback. |
| 13 | Post-launch growth and AI | Evaluate adoption, integrations, collaboration, reporting and AI use cases with privacy controls. |

## Phase 3 exit criteria

- [x] Implement the original seven migrations and 11 tables, generate types and inspect the hosted target read-only.
- [x] Preserve the first seven files and apply two corrective migrations locally for the deletion, billing, privileges, financial, provisioning and index findings.
- [x] Verify 9/9 versions, generated types, 154 pgTAP assertions, the concurrent upgrade test, local security advisor and schema lint.
- [x] Restore the encrypted backup, verify the baseline, rehearse the nine migrations and reconcile the hosted preview.
- [x] Obtain separate developer approval and recheck the target and recovery cutoff before rollout.
- [x] Deploy and verify hosted history, backfill, RLS, privileges and security findings. Record the outcome before beginning Phase 4.

Business data remains in AsyncStorage. Application integration is scheduled for Phase 5.
