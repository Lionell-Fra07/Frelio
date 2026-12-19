# Personal workspace beta walkthrough

The roadmap's phase 11 covers subscriptions. This walkthrough tracks the separately requested first-use work. It does not certify purchases, billing, hosted services or a physical device.

## First session

The signed-out flow supports both an immediate session and a confirmation-required response. Signup sends the optional name in full_name. Provisioning creates the workspace, profile and workspace preferences. The existing local configuration auto-confirms ordinary signups. The local tests also generate a single-use signup link to exercise verification without changing that configuration.

Home opens directly. Set up workspace is optional. Continue through the introduction, choose Personal, enter a display name and select ZAR. An interrupted setup can be resumed from Home on this installation. More also opens Workspace introduction. Skip leaves the saved profile alone. Switching workspaces keeps demo records separate.

From a verified empty account, choose Add client. Save, then choose Create linked project. The client detail screen also offers New project. Projects default to Planning, so look under Projects to open the saved project. Choose Add task, then Create invoice on the project. Save draft and open it from Finances > Invoices.

## Persistence

| Control | Behavior |
| --- | --- |
| More > Edit profile | Name feeds the greeting and sender fallback. The contact email does not change the Auth login. Title appears in More. |
| More > Business settings | Business name, contact details and address supply the invoice sender. |
| More > Invoice preferences | Prefix, terms and notes initialize new invoices. Currency sets defaults and filters financial summaries. Historical amounts retain their currencies. |
| Existing device profiles | Older device-only profile, business and invoicing settings are retained until the corresponding section is saved. New installations read the account profile. |
| Appearance | System follows the OS. Light and Dark override it for this account on this installation. |
| Notification preferences | Three account-specific device switches save their choices. No reminders or payment alerts are delivered. The bell lists local activity and marks it seen independently. |
| Introduction, mode and demo | Account-specific device storage. Clearing the installation removes drafts, introduction progress, local activity and demo data. A clean installation can offer setup again. |

## Open checks before inviting testers

- Verify the hosted migration history includes 20261216165032_atomic_personal_invoice.sql. The documented nine-migration checkpoint predates it.
- Check real email delivery, redirect destinations, re-opening a used link, returning after process termination and password recovery on the target build. The local mail test requested an Expo Go LAN callback and received an HTTP redirect to 127.0.0.1:3000. That destination cannot return a phone to the app. The test consumed the session in Node and confirmed a password change, rejection of the old password and rejection of the used link.
- More > Privacy policy and More > Terms of service contain preview text with local-only storage descriptions. They do not describe the current personal cloud workflow. More > Help and support is a static guide with no contact action.
- More > Explore demo workspace opens a separate device workspace that starts empty. Finances > Invoice > Mark as sent records a status without delivering an email.
- Before a private beta, use test data and verify isolation on a shared device after sign-out. Do not use a hosted key in the local test harness.

Run the application tests against the loopback stack, then run the database suites separately. The cascade suite counts business rows globally. The generated confirmation test uses the local Studio container's admin key only in the Node test process. It never enters the Expo app.
