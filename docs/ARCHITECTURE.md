# Frelio Architecture

## Runtime structure

Frelio is an Expo/React Native application using Expo Router. Expo SDK major version is 58 (`package.json`). Native directories are absent, so native output is generated through Expo Continuous Native Generation; native behavior is configured in `app.json`.

```text
src/app/_layout.tsx
├── AuthProvider (`src/services/auth.tsx`)
├── WorkspaceProvider (`src/services/workspace.tsx`)
└── Stack
    ├── protected `(tabs)` workspace
    ├── protected detail/edit/settings routes
    ├── `(auth)` signed-out routes
    ├── `auth/callback`
    └── `reset-password`
```

## Routes

- Auth: `src/app/(auth)/sign-in.tsx`, `sign-up.tsx`, `verify-email.tsx`, `forgot-password.tsx`.
- Tabs: `src/app/(tabs)/index.tsx`, `projects.tsx`, `clients.tsx`, `finances.tsx`, `more.tsx`.
- Workspace routes: `onboarding.tsx`, `notifications.tsx`, `deadlines.tsx`, `settings/[section].tsx`, `edit/[kind].tsx`.
- Details: `project/[id].tsx`, `client/[id].tsx`, `invoice/[id].tsx`, `task/[id].tsx`.
- Callback/recovery: `auth/callback.tsx`, `reset-password.tsx`.

## State and persistence

`WorkspaceProvider` owns a versioned `Workspace` object containing separate `demo` and `personal` record sets, profiles, preferences, and activity. Mutations are in-memory React state changes followed by JSON serialization to `AsyncStorage` under `frelio.workspace.v1.<userId>`. This is local persistence, not a database repository or synchronization layer.

`AuthProvider` owns the Supabase session, subscribes to auth state changes, restores the session, and starts/stops token refresh with app foreground state. `src/config/supabase.ts` creates a client only when public environment variables are present.

## Domain and UI boundaries

- Domain types: `src/types/workspace.ts`.
- Ledger/date/currency calculations: `src/services/ledger.ts`.
- Navigation helpers: `src/services/navigation.ts`.
- Initial empty workspace: `src/services/workspace-defaults.ts`.
- Forms: `src/components/forms/`.
- Shared primitives and fields: `src/components/ui/`.
- Dashboard/record renderers: `src/components/dashboard/`, `src/components/records/`.

## Architectural concerns

There is no repository abstraction for business data, no server-side authorization boundary, no schema validation library for persisted records, and no conflict/offline-sync strategy. Local state is also coupled to route forms and activity recording. The workspace provider removes the previous user's local key when the account changes/signs out; this is a privacy choice but makes local recovery/export impossible and must be an explicit product decision before beta.

