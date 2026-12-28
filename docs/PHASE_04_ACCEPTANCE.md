# Phase 04 · Founder acceptance

## Approve a tester

Use only the [dedicated beta SQL Editor](https://supabase.com/dashboard/project/glrvpyvyiprhsfyhuhzh/sql/new) as the project owner with the postgres role. Check the project ref is `glrvpyvyiprhsfyhuhzh`. Never put addresses, UUIDs or credentials in Git.

1. Verify the exact inbox privately. Paste [approve.sql](../supabase/beta/approve.sql) into a private query. Replace the empty string in `btrim('')` with the single address, doubling embedded single quotes. Run once. Success with no rows means approval. This sends no invitation.
2. Have the tester sign up at [Frelio beta](https://frelio-beta-951e.netlify.app/) or in the beta APK. They must confirm the email before receiving temporary access.
3. In the beta Auth Users page, confirm the exact email and confirmation status and copy that user's UUID. Do not use a workspace UUID.

## Temporary Premium assistant access

The beta-only [migration](../supabase/beta/20261228170651_beta_assistant_access.sql) requires the private invite overlay. Run the following operations separately in the same beta SQL Editor, replacing the UUID placeholder. Choose a finite future time with a timezone or adjust the seven-day interval.

Grant or extend access

```sql
select beta_access.set_assistant_premium('<confirmed-user-uuid>'::uuid, now() + interval '7 days');
```

Verify the base tier, expiration and effective assistant tier

```sql
select a.tier as underlying, a.enabled, a.beta_premium_until, e.tier as effective
from private.ai_access a join private.ai_effective_access e using(user_id)
where a.user_id = '<confirmed-user-uuid>'::uuid;
```

Revoke immediately

```sql
select beta_access.set_assistant_premium('<confirmed-user-uuid>'::uuid, null);
```

Only assistant report permissions and the assistant quota change. No payment, full-app subscription or workspace membership is created. Disabled accounts remain disabled. New records default to Free. At expiry or revocation the underlying allowance applies, including prior usage. Users already over that limit must wait for the monthly reset. Existing history is retained. Removing an invitation alone does not terminate sessions. Revoke the grant explicitly before removing approval.

Use **Usage and plans → Refresh usage** after a change. The server rechecks access for each new report or reservation. A previously loaded screen can show stale permissions until refreshed.

## Controlled acceptance checklist

- [ ] Unlisted registration is refused. Approved external mail arrives. Confirm on mobile web in a signed-out browser, check the correct dashboard and reject replay.
- [ ] Install the signed APK on Android. Test confirmation in the originating installation, both closed and backgrounded, with fresh links.
- [ ] Run outstanding invoices, deadlines, expenses and revenue on both surfaces. Verify figures against fictional records. Check empty results, keyboard, scrolling, back navigation and rendering.
- [ ] Reopen history after sign-out and sign-in. Confirm an unsupported writing request uses no allowance. Check monthly and burst limits.
- [ ] On a separately authorized test account, verify Free restrictions, grant temporary assistant Premium, refresh usage, try client revenue and task priorities, then revoke or expire and verify the original tier and counters.
- [ ] Switch two accounts and verify no data, draft or conversation crosses workspaces. Log out and check back navigation. Record outcomes without credentials, private messages or email links.
