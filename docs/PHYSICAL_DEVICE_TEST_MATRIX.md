# Frelio signed device acceptance

**0 runs. Both platforms are pending.** A code export, web renderer or emulator cannot sign this off. Repeat every row for the actual release candidate on each supported platform. Record pass, fail or blocked separately with build number, commit/tree, device, OS, timezone, connection, tester, date and sanitized evidence. File one defect per failed outcome. Retest on a new build after changes.

Use a compact phone and a large phone on each platform, the oldest supported OS available and the latest public stable OS. Check the signed build’s actual deployment target against the [SDK 58 table](https://docs.expo.dev/versions/latest/). Include Android gestures and three-button navigation, iOS home indicator and cutout. Exercise a tablet if listed. Test a slow device, large fonts, orientation lock and reduced motion. Use isolated test accounts A and B, two devices signed into A, a controlled inbox, fake businesses and a fixed ledger. Never place credentials or customer details in evidence.

|ID|Procedure and expected outcome|iOS|Android|
|---|---|---|---|
|01|Install via the intended channel on clean devices. Verify icon, splash, identifier, version and environment, no Metro dependency, unexpected permissions or LAN traffic.|Pending|Pending|
|02|Register A, test malformed and duplicate signup, wrong password, empty submission, unverified login, resend throttling. No duplicate user or workspace, no sensitive error.|Pending|Pending|
|03|Open newest real verification mail on originating install, foreground and killed. Test duplicate, expired and mismatched destination. One valid session only. Try another install without the verifier and require a fresh flow.|Pending|Pending|
|04|Request reset, cancel once, then follow the latest hosted HTTPS mail on the same device. No localhost, one password screen, weak passwords refused, new password works, old password and reused link fail.|Pending|Pending|
|05|Finish onboarding, force close at each step. Resume correct account. Background through expiry, revoke session and reconnect. No stale screen or cross-account restoration. Confirm logout offline is clearly successful or clearly failed, retry online.|Pending|Pending|
|06|Switch personal and demo repeatedly. Create, edit and delete sample clients, check search, validation and linked client deletion. No demo data in personal tables.|Pending|Pending|
|07|Link a project and client, budget and dates. Add tasks, mark complete, reopen, rename and reorder milestones. Check progress, deadlines and visibility after relaunch.|Pending|Pending|
|08|Create a ZAR draft with 2 × 50, 10% discount and 15% tax. Expect 103.50. Mark sent, check outstanding, duplicate number handling, edit a client, preserve snapshot. No email or funds move.|Pending|Pending|
|09|Mark paid on a valid date this month. Reject future and pre-issue payment, paid edits/deletion and deep-link edits. Remove linked project/client, preserve history. Review corrections with support.|Pending|Pending|
|10|Add ZAR 20.25 expense and separate USD records. On an otherwise empty ledger verify ZAR income 103.50, outstanding 0, expense 20.25, net 83.25. Verify dashboard, client, chart and finance filters. Switch currency and cross Johannesburg midnight/month boundary.|Pending|Pending|
|11|A1 and A2 open the same expense at 50. Save 75 on A1, rename or delete on A2. Require conflict and fresh read of 75. Repeat for client, project, child, invoice line, profile and payment races.|Pending|Pending|
|12|Disconnect mid-save and during initial read, restore slow connectivity and retry, double tap, suspend and kill app. Verify loading, error, empty and retry screens, no duplicates or silent loss. Check low disk and cold migrations.|Pending|Pending|
|13|With synthetic damaged storage retry, preserve a copy then reopen. Verify recovery copy survives restart, failed backup leaves source intact, unsupported schema and missing key stay safe. Never damage a tester’s real installation.|Pending|Pending|
|14|Sign out A while requests are pending, switch to B, restart and navigate back. No A avatar, message, toast or records. Check native encrypted session and cache migration, backup exclusion, device lock, uninstall and restore on test devices.|Pending|Pending|
|15|Delete disposable A after wrong password and cancel checks. Require exact DELETE and fresh proof. Test response loss, retry, second device, expired proof and interrupted cleanup. Verify server cascades, device sign-out and B untouched. Confirm external request route too.|Pending|Pending|
|16|Exercise all five tabs, profile, legal pages from signed-in and signed-out states, nested links, keyboard dismissal, back/swipe and deep links. AI unavailable, no model call, purchase prompt or dead-end. Email-only login.|Pending|Pending|
|17|Repeat in both themes with VoiceOver and TalkBack, largest text, reduced motion, long names and translated keyboard. Check focus, tab labels, modal dismissal, errors read aloud, touch targets, cutouts and contrast.|Pending|Pending|
|18|Create a large synthetic workspace and scroll, navigate repeatedly, background/restore and monitor memory, startup, long frames, thermal issues and storage growth. Record numbers and investigate any crash, freeze or missing data.|Pending|Pending|
|19|Send a consented synthetic report externally only during approved rehearsal. Test no mail client, cancelled compose, diagnostics off/on, receipt, escalation, rollback notice and build withdrawal.|Pending|Pending|

Block invitations for identity, privacy, money, data loss, startup or critical accessibility failures. Review all other failures before sign-off. Record separate QA and release-owner approvals and attach the exact candidate identifiers.
