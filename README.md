# Frelio

Frelio is an Expo SDK 58 freelance workspace for Android, iOS and web. It connects clients, projects, tasks, invoices and expenses in a local-first interface.

## Run the app

```sh
npm ci
npx expo start
```

Open a compatible Expo client, or press `w` for web. Use a development build when your installed client does not include the SDK-compatible native modules.

## Workspaces

The first authenticated launch opens an empty workspace populated with the Supabase user's email/profile metadata. **Set up workspace** opens the optional introduction; empty client, project and finance states are shown until business data is connected. Local workspace edits are stored in AsyncStorage. Clearing browser or app storage removes that installation’s records.

## Financial behavior

- Revenue is recognized on the recorded payment date. Outstanding balances include sent and overdue invoices. Drafts are excluded.
- Invoice line amounts are rounded to cents. The percentage discount is applied to the subtotal, followed by tax on the discounted amount.
- Each invoice, project budget and expense keeps its currency. Dashboard and finance summaries use the selected currency. Changing it performs no exchange-rate conversion.
- Marking an invoice as sent or paid changes its local status. Email delivery, PDF generation, payment collection and push reminders require further integration.

## Development

```sh
npx tsc --noEmit
npx expo lint
npx expo-doctor
node --test tests/ledger.test.mjs
```

Routes live in `src/app/`, reusable UI and editors in `src/components/`, and design tokens in `src/constants/theme.ts`. The persistence boundary is `src/services/workspace.tsx`. Ledger calculations and demo initialization live alongside it.

Supabase email/password authentication is implemented in `src/services/auth.tsx`. Setup, redirect URLs, development-build guidance and the manual verification checklist are documented in [`AUTH_SETUP.md`](./AUTH_SETUP.md). Business database persistence and cross-device sync are still future integrations. Keep server credentials outside the app.
