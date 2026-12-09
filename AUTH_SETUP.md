# Frelio authentication setup

Frelio now uses Supabase Auth for email/password accounts. This task intentionally does not create business tables, profiles, or cross-device workspace sync.

## Architecture

- `src/config/supabase.ts` creates the Supabase client from `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is safe for a client app; no service-role key is used.
- `src/services/auth.tsx` provides session restoration, foreground/background token refresh, sign up, sign in, sign out, verification resend, password recovery, password updates, and callback handling.
- `src/app/_layout.tsx` waits for the initial auth state before mounting navigation. SDK 58 protected routes keep the workspace routes unavailable to signed-out users.
- `src/app/(auth)/` contains the sign-in, sign-up, verification, and forgot-password screens. `src/app/reset-password.tsx` is opened only after a recovery callback.
- `src/app/auth/callback.tsx` validates the callback target and handles Supabase PKCE codes, implicit-flow access/refresh tokens, and `token_hash` email links.
- `src/services/workspace.tsx` stores workspace data under a user-specific AsyncStorage key and removes the previous account's cached key when signing out or changing accounts.

## Supabase dashboard settings

In Supabase Dashboard:

1. Go to Authentication → Providers → Email.
2. Enable Email provider and enable Confirm email for the intended verification flow.
3. Go to Authentication → URL Configuration → Redirect URLs and add the stable native callback exactly:

   `frelio://auth/callback`

4. For Expo Go testing, add the exact URL produced by `Linking.createURL('auth/callback')` for that running session. Expo Go URLs are host/port dependent and look like:

   `exp://<lan-host>:<port>/--/auth/callback`

   If your project policy allows it, an appropriate wildcard for development can be used instead of adding every LAN URL. Keep production redirect entries exact and narrow.
5. If testing web, add the actual development URL, commonly:

   `http://localhost:8081/auth/callback`

   If Expo starts web on another port, add that exact port. Add the final HTTPS web callback when a production web domain exists.
6. Keep the Site URL and redirect allow-list restricted to domains/schemes owned by Frelio. Do not add broad external URLs.

The existing `app.json` already contains:

```json
"scheme": "frelio"
```

The callback URL passed to Supabase is generated at runtime with Expo Linking. For a development build or standalone build it resolves to `frelio://auth/callback`.

The default Supabase email templates can be used because the callback handler accepts the session fragment. If templates are customized to send `{{ .TokenHash }}`, the handler also verifies `token_hash` with the supplied email OTP type. Keep the email links pointed at the redirect URL passed by Supabase; do not put a service key in a template or app bundle.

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
- Native sessions currently use AsyncStorage, matching the Supabase React Native setup and existing project dependencies. AsyncStorage is persistent but not encrypted. Before production release, evaluate a SecureStore-backed Supabase storage adapter and device-compromise requirements; changing storage requires a migration/sign-in plan.
- Email delivery needs production SMTP, sender/domain configuration, rate limits, and abuse monitoring. Supabase's default mail service is for development/testing limits.
- Add row-level security and authenticated ownership checks before introducing business tables. Client-side route protection is not a substitute for database authorization.
- Configure exact production redirect URLs, app identifiers, privacy/terms URLs, monitoring, and recovery/support procedures before release.

## Reference documentation

- [Expo SDK 58 protected routes](https://docs.expo.dev/router/advanced/protected/)
- [Expo SDK 58 Linking](https://docs.expo.dev/versions/v58.0.0/sdk/linking/)
- [Supabase React Native Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Supabase native mobile deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
