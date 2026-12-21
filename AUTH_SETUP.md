# Frelio authentication setup

Frelio now uses Supabase Auth for email/password accounts. New workspaces are empty and hydrate the profile from the authenticated Supabase user. Business-table synchronization remains schema-dependent and is not fabricated when the project schema is unavailable.

## Architecture

- `src/config/supabase.ts` creates the Supabase client from `EXPO_PUBLIC_SUPABASE_URL` and the existing `EXPO_PUBLIC_SUPABASE_KEY` environment variable. `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is also accepted for compatibility. The publishable key is safe for a client app; no service-role key is used.
- `src/services/auth.tsx` provides session restoration, foreground/background token refresh, sign up, sign in, sign out, verification resend, password recovery, password updates, and callback handling.
- `src/app/_layout.tsx` waits for the initial auth state before mounting navigation. SDK 58 protected routes keep the workspace routes unavailable to signed-out users.
- `src/app/(auth)/` contains the sign-in, sign-up, verification, and forgot-password screens. `src/app/reset-password.tsx` is opened only after a recovery callback.
- `src/app/auth/callback.tsx` validates the callback target and handles Supabase PKCE codes, implicit-flow access/refresh tokens, and `token_hash` email links.
- `src/services/workspace.tsx` stores user-created workspace edits under a user-specific AsyncStorage key, removes the previous account's cached key when signing out or changing accounts, and hydrates the profile from Supabase Auth metadata.

## Supabase dashboard settings

In Supabase Dashboard:

1. Go to Authentication → Providers → Email.
2. Enable Email provider and enable Confirm email for the intended verification flow.
3. For the current Expo Go session, leave Site URL as `http://localhost:3000`. The app supplies an explicit redirect URL for both sign-up and password recovery, so Site URL is only the fallback when no redirect is supplied.
4. Go to Authentication → URL Configuration → Redirect URLs and add the current Expo Go callback exactly:

   `exp://192.168.0.235:8081/--/auth/callback`

   This is the current machine's Wi-Fi address and Expo's default port. If the QR code or Metro output shows a different host or port, replace this entry with the exact value produced by `Linking.createURL('auth/callback')`. Expo Go URLs are host/port dependent and look like:

   `exp://<lan-host>:<port>/--/auth/callback`

   For convenience during local Expo Go work, Supabase also supports the wildcard `exp://**/--/auth/callback`; keep production redirect entries exact and narrow.
5. Add the stable development/production-build callback now:

   `frelio://auth/callback`

6. If testing web, add the actual development URL, commonly:

   `http://localhost:8081/auth/callback`

   If Expo starts web on another port, add that exact port. Add the final HTTPS web callback when a production web domain exists.
7. Keep the Site URL and redirect allow-list restricted to domains/schemes owned by Frelio. Do not add broad external URLs.

The existing `app.json` already contains:

```json
"scheme": "frelio"
```

The callback URL passed to Supabase is generated at runtime with Expo Linking. In the current Expo Go session it resolves to `exp://192.168.0.235:8081/--/auth/callback`; in a development build or standalone build it resolves to `frelio://auth/callback`.

The default Supabase email templates can be used because the callback handler accepts the session fragment. If templates are customized to send `{{ .TokenHash }}`, the handler also verifies `token_hash` with the supplied email OTP type. Keep the email links pointed at the redirect URL passed by Supabase; do not put a service key in a template or app bundle.

## Phone smoke test with Expo Go

1. Put the phone and development computer on the same Wi-Fi network.
2. Start Metro with `npx expo start --host lan`.
3. Use the URL shown beside the QR code/Metro output. For the current session it is `exp://192.168.0.235:8081`.
4. The callback is that URL plus `/--/auth/callback`:

   `exp://192.168.0.235:8081/--/auth/callback`

   Do not use `frelio://` inside Expo Go; Expo Go owns the `exp://` scheme. If Metro chooses another port, uses a tunnel, or the computer gets another LAN address, update Supabase with the newly generated callback URL (or use the development wildcard during local testing).
5. Open the project in Expo Go by scanning the QR code. Register with a test email, open the verification email on the same phone, and return to Frelio. Repeat the same flow for password recovery.
6. If the email link opens a browser instead of Expo Go, use a development build for the end-to-end test. A development build registers `frelio://auth/callback` and is the reliable native target.

## Development build and Expo Go

The `frelio://` scheme is registered when native projects are generated. Create a new development build after changing the scheme or native configuration:

```sh
npx expo run:android
npx expo run:ios
# or use an EAS development build
```

Expo Go uses its own `exp://` scheme and a dynamic `/--/` path. The auth screens can be exercised in Expo Go, but email callbacks are more reliable in a development build because it owns the stable `frelio://auth/callback` scheme. A development build is the recommended way to validate verification and reset links end to end.

## Test checklist

Run the static checks:

```sh
npx tsc --noEmit
npx expo lint
node --test tests/ledger.test.mjs
```

Manual checks in a configured Supabase project:

1. Register with a valid email and a password of at least 8 characters; confirm the app shows the check-email screen.
2. Register the same email again; confirm a friendly duplicate-account error.
3. Try malformed emails and weak passwords; confirm the submit action is rejected and duplicate taps do not create duplicate requests.
4. Open the verification email on a development build; confirm the callback establishes a session and opens the dashboard.
5. Try incorrect credentials and an unverified account; confirm no dashboard access and a useful error.
6. Sign in successfully, close/reopen the app, and confirm the session is restored without an auth-screen flicker.
7. Request a password reset, open the email on the development build, choose a new password, and sign in with it.
8. Open More → Account → Sign out; confirm the app returns to sign in.
9. Sign in as a second user; confirm the first user's local workspace is not visible and the previous cached key was removed.
10. Open a malformed, expired, wrong-scheme, or wrong-path callback; confirm it is rejected without creating a session.

The static checks are automated. The Supabase email, deep-link, session restart, logout, and account-switch checks require a real configured project and device/development build.

## Security and production requirements

- Only the public Supabase URL and publishable key belong in Expo environment variables. Never ship a service-role key, database password, or SMTP credential.
- Passwords are sent only to Supabase Auth and are never written to AsyncStorage or Frelio workspace data. The app avoids logging credentials, access tokens, or refresh tokens.
- Native sessions currently use the existing Expo SQLite-backed `localStorage` adapter. It is persistent but not encrypted. Before production release, evaluate a SecureStore-backed Supabase storage adapter and device-compromise requirements; changing storage requires a migration/sign-in plan.
- Email delivery needs production SMTP, sender/domain configuration, rate limits, and abuse monitoring. Supabase's default mail service is for development/testing limits.
- Add row-level security and authenticated ownership checks before introducing business tables. Client-side route protection is not a substitute for database authorization.
- The configured publishable key could not read the project's REST OpenAPI schema during implementation (`401 Unauthorized`), so no table names or columns were guessed. Provide the existing schema/RLS contract before wiring clients, projects, invoices, or expenses to Supabase.
- Configure exact production redirect URLs, app identifiers, privacy/terms URLs, monitoring, and recovery/support procedures before release.

## Reference documentation

- [Expo SDK 58 protected routes](https://docs.expo.dev/router/advanced/protected/)
- [Expo SDK 58 Linking](https://docs.expo.dev/versions/v58.0.0/sdk/linking/)
- [Supabase React Native Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)

## Social sign-in and registration

Enable Google, GitHub or Apple in Supabase Authentication → Providers. Register each OAuth app with the callback shown in Supabase (https://emdhhidnfpmkwuswinnn.supabase.co/auth/v1/callback for this project). Store provider credentials only in Supabase. For Google use a Web application client. For Apple use a Services ID and rotate the client secret before expiry.

Allow frelio://auth/callback and the exact web /auth/callback URLs under Redirect URLs. Use a development build for native OAuth. Reopen either account screen after enabling a provider. Buttons follow the public Auth settings and disappear if those settings cannot be loaded.

Test cancellation, first login, sign-out and repeat login on each platform. PKCE email confirmation and recovery code links also need the originating browser or app to retain the verifier. Test these with fresh links on the same device.
