# Frelio authentication setup

## Approving one external beta tester

1. Confirm the exact inbox privately with the tester. Open the [beta SQL Editor](https://supabase.com/dashboard/project/glrvpyvyiprhsfyhuhzh/sql/new) as the founder and verify project ref `glrvpyvyiprhsfyhuhzh`. Use the postgres role.
2. Paste [approve.sql](supabase/beta/approve.sql) into a private query. In that copy alone, change `btrim('')` to e.g. `btrim('tester@example.org')` using the real address. Double any embedded single quote. Run once. Success with no rows means the hook accepted the address. Repeating is safe. Case and outer spaces are normalized, plus aliases are distinct. Keep addresses out of source control and shared queries.
3. Approval sends no mail and creates no account. Give the tester the [beta site](https://frelio-beta-951e.netlify.app/) or beta Android build. Have them choose Sign up with that exact address, then open the newest confirmation privately. On web, open in a signed-out browser. That browser gets the session and reload requires sign-in. On Android use the same installation that initiated signup. Existing users should sign in or reset their password.
4. Check that the tester reaches their own dashboard, signs out and signs back in. Removing an invitation only blocks future registration. It does not revoke existing sessions or accounts.

Keep Before User Created pointed at `beta_access.before_signup`, email confirmation enabled and custom SMTP active. Never push the local development config to beta. The exact returns are `https://frelio-beta-951e.netlify.app/auth/callback` and `frelio://auth/callback`. Retain the [web signup template](supabase/templates/beta-confirmation.html) from [FR-BETA-001](docs/FR-BETA-001.md) and native PKCE.

Before group onboarding, verify Brevo sender status, free quota and disabled link tracking. Budget for resends and resets within the observed 30 Auth emails/hour and one-minute interval. Pilot one approved external inbox first, including spam placement and cold and warm Android opens. Never collect passwords or confirmation links.

Frelio now uses Supabase Auth for email/password accounts. New workspaces are empty and hydrate the profile from the authenticated Supabase user. Business-table synchronization remains schema-dependent and is not fabricated when the project schema is unavailable.

## Architecture

- `src/config/supabase.ts` creates the Supabase client from `EXPO_PUBLIC_SUPABASE_URL` and the existing `EXPO_PUBLIC_SUPABASE_KEY` environment variable. `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is also accepted for compatibility. The publishable key is safe for a client app; no service-role key is used.
- `src/services/auth.tsx` provides session restoration, foreground/background token refresh, sign up, sign in, sign out, verification resend, password recovery, password updates, and callback handling.
- `src/app/_layout.tsx` waits for the initial auth state before mounting navigation. SDK 58 protected routes keep the workspace routes unavailable to signed-out users.
- `src/app/(auth)/` contains the sign-in, sign-up, verification, and forgot-password screens. `src/app/reset-password.tsx` is opened only after a recovery callback.
- Signed native releases use PKCE codes on the originating installation. Development also handles token hashes and legacy session fragments. Do not log full callback URLs.
- Supabase removes the local session at successful logout. Other accounts and unsynced records must survive. Native SQLite session values and per-owner AsyncStorage snapshots use AES-GCM with device-only SecureStore keys. Existing plaintext is migrated when accessed and saved. Do not infer erasure of old backups, offline devices or database pages. Browser storage has no native protection. Rebuild the app after native dependency changes.

## Local phone testing

1. Use the local Supabase Docker stack. Run `scripts/start-local.ps1` from PowerShell after reviewing its prerequisites. Check Metro’s LAN address and port 8082. On a phone neither the development computer nor Supabase is at the phone’s loopback address.
2. Set the exact Expo Go URL in local `supabase/config.jsonc` if the LAN address changes. The path is `/--/auth/callback`. A local CLI stop and start with volumes retained is needed for Auth config changes. Do not reset the database. The fallback and installed app return are `frelio://auth/callback`.
3. Mailpit at http://127.0.0.1:54324 is a local testing inbox only. The development recovery template provides a direct installed-app link and the Expo Go address with a one-time token hash. Use one route only. The local computer verification link uses the local API and cannot be opened via phone loopback. Keep these credentials private. Local ordinary signups may auto-confirm.

## External environment

Use a dedicated approved beta Supabase project with confirmation enabled, verified SMTP domain and sender, delivery and abuse limits, and a tested recovery procedure. Use the default HTTPS Supabase confirmation URL in mail, with a narrowly allowed `frelio://auth/callback` return and a controlled HTTPS fallback. Never upload the local email template or Expo, LAN or wildcard redirects. Test same-install PKCE including killed and backgrounded app states, expired links and replays. Confirm all schema, RLS and function versions before enrollment.

Email and password are the beta scope. Google, Apple and GitHub buttons require a development build, `EXPO_PUBLIC_DEV_SOCIAL_AUTH=true` and an enabled server provider. Expo Go is excluded. Before enabling social login in a later release, validate OAuth client registration, consent, redirect ownership and provider secrets in the server dashboard. Review Apple's equivalent login requirement, provider revocation on deletion and reauthentication for passwordless accounts. Check account linking, duplicate emails and cancellation on both platforms.

## Test checklist

Run the static checks:

```sh
npx tsc --noEmit
npx expo lint
node --test tests/ledger.test.mjs
```

Manual checks in a configured Supabase project:

1. Register with a valid email and a password of at least 8 characters; confirm the app shows the check-email screen.
2. Register the same email again; confirm a non-sensitive response (the server can conceal duplicates).
3. Try malformed emails and weak passwords; confirm the submit action is rejected and duplicate taps do not create duplicate requests.
4. Open the verification email on a development build; confirm the callback establishes a session and opens the dashboard.
5. Try incorrect credentials and an unverified account; confirm no dashboard access and a useful error.
6. Sign in successfully, close/reopen the app, and confirm the session is restored without an auth-screen flicker.
7. Request a password reset, open the email on the development build, choose a new password, and sign in with it.
8. Open More → Account → Sign out; confirm the app returns to sign in.
9. Sign in as a second user; confirm the first user's local workspace is not visible and its encrypted cache remains isolated.
10. Open a malformed, expired, wrong-scheme, or wrong-path callback; confirm it is rejected without creating a session.

The static checks are automated. The Supabase email, deep-link, session restart, logout, and account-switch checks require a real configured project and device/development build.

## Reference documentation

- [Expo SDK 58 protected routes](https://docs.expo.dev/router/advanced/protected/)
- [Expo SDK 58 Linking](https://docs.expo.dev/versions/v58.0.0/sdk/linking/)
- [Supabase React Native Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
