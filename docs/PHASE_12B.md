# Phase 12B · Frelio iPhone review

## Open the local build

Connect the phone and laptop to the same Wi-Fi. Open `.expo/frelio-phone.png` on the laptop and scan it with the iPhone Camera. Choose Expo Go with SDK 58 support. The current LAN address is `exp://192.168.0.235:8082`. Allow Local Network access if prompted.

The running process uses the existing `scripts/start-local.ps1` launcher and local Supabase on port 54321. Use a local test account or Demo for changes. No hosted database, credentials file or migration was changed. The QR code is local and will need to change if the laptop IP changes.

On Windows, `metro.config.js` loads `scripts/metro-windows-dirents.cjs` to check suspected OneDrive symlinks against Node’s file metadata before Metro tries to read a link. This applies to project files in the bundler process. To restart with local Supabase, run this from the repository root after stopping the previous server.

```powershell
.\scripts\start-local.ps1
```

## Navigation

In the WhatsApp recording at 5.33–6.16 seconds the lens spans adjacent icons, reverses toward Calls and settles before the screen changes. In the Frelio recording around 1.05 seconds the project screen has already opened while the indicator is still near Home. The change separates the preview from the selected route.

The mobile dock uses one Gesture Handler recognizer. Finger position maps to a continuous coordinate using the measured width, inner padding and writing direction. Reanimated updates the capsule and nearby icons on the UI thread. A decaying movement signal controls stretch and highlight direction. The capsule is bounded even while stretched. Movement does not request a route. A valid release rounds to the nearest tab, emits one preventable Router tabPress and navigates only if the destination differs. Releasing outside the bar or cancelling returns to the selected route. Keyboard and screen-reader activation retain individual tab controls. The desktop rail remains separate.

On supported iOS 26+ systems the shell uses [Expo GlassView](https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/). Older iOS versions use [BlurView](https://docs.expo.dev/versions/v58.0.0/sdk/blur-view/), Android uses a tinted translucent surface and web uses the blur fallback. Reduce Transparency selects an opaque iOS surface. The moving lens uses scaled icons, directional glints, translucent edges and shadows. It does not optically refract the pixels underneath. [Router native tabs](https://docs.expo.dev/router/advanced/native-tabs/) leave the bar to the OS. Keeping the custom dock allows measured tracking, release control and the existing sidebar and navigation events. No custom build is required for this implementation.

## Interaction details

- Shared timing uses 80 ms press feedback, 165 ms small transitions, 230 ms standard transitions and 340 ms reveals. Release uses springs. Reduce Motion keeps direct finger feedback and removes spring travel.
- Home groups the date, greeting and workspace. Cards open related screens. The task shortcut uses the sole project, offers a picker for several projects or guides users to create the first project.
- Revenue and cash flow use layered SVG gradients and a data-dependent chart reveal. Values change atomically at their existing precision. The decorative ring in the empty state represents no data. No sample entries or changes to ledger calculations were introduced.
- Projects, invoices, clients, expenses and tasks have contextual empty states. Filters use measured selection backgrounds. Task styling, badges, progress, expandable contact details, cards and lists respond to changes.
- Forms use focus transitions, native keyboard handling, scrollable sheets and loading feedback. The iOS modal backdrop adds light blur when allowed. Pull-to-refresh uses the existing sync path in personal workspaces and is guarded during pending operations. Demo stays local.
- Selection ticks are rate limited. Quick actions and task completion use light feedback, confirmation of deletion uses medium feedback, invalid drafts can warn, and confirmed saves and payments use success feedback. Availability depends on the device and OS.

## Physical acceptance checklist

These checks are pending on a physical iPhone.

### Navigation

- [ ] Press each tab and check immediate visual feedback.
- [ ] Hold a tab and check the glass expands.
- [ ] Slide slowly across all five tabs. The current screen stays visible.
- [ ] Pause between icons. The lens stays under the finger between destinations.
- [ ] Drag faster. The capsule stretches and stays inside the bar.
- [ ] Check nearby icons enlarge progressively and restore as the lens passes.
- [ ] Reverse direction several times without lifting.
- [ ] Release over the intended tab. Check one navigation and a spring settle.
- [ ] Drag above the bar and release. Check the original tab returns without navigation.
- [ ] Try quick taps, including the active tab.
- [ ] Review both light and dark appearances over scrolled content.
- [ ] Interrupt a spring with another gesture and repeat rapidly.
- [ ] Check the last row on every tab clears the dock and the iOS home gesture works.

### General experience

- [ ] Check buttons, profile avatar, notification bell and all five quick actions.
- [ ] Press cards and transaction rows and check the correct detail opens.
- [ ] Check tab, detail and editor transitions and back history.
- [ ] Toggle a task, then complete a project. Verify task styling, progress and confirmation.
- [ ] Change periods, record a payment and add an expense. Verify amounts, currency and dates before and after reopening.
- [ ] Check empty projects, clients, invoices, expenses, tasks and zero-income states. Try a search with no matches.
- [ ] Open dropdowns, calendar, currency selector and confirmation sheets. Focus the last field with the keyboard visible and save or cancel.
- [ ] Check haptics are restrained, including fast dragging, switches, invalid drafts, successful saves and destructive confirmation.
- [ ] Check fast scrolling, pull-to-refresh, retry and workspace switching for dropped frames or stale data.
- [ ] Verify sign-in, profile persistence, record creation and editing, and isolation between personal and demo workspaces.
- [ ] Repeat navigation with Reduce Motion and Reduce Transparency. Test VoiceOver activation and larger text.

## Files

- Root configuration and dependency resolution in `app.json`, `package.json`, `package-lock.json`. Expo aligned eight existing dependencies within SDK 58 and registered the existing status bar plugin. No new direct dependencies.
- `src/app/` contains changes in the root layout, all six files in (tabs), client, project and invoice details, onboarding and settings.
- `src/components/` contains changes in navigation/WorkspaceNav and useDockGesture, dashboard/HomeSections, MetricCard and RevenueChart, records/FinanceRows, ProjectCard and TaskCheck, auth/AuthShell, forms/FormLayout and InvoiceForm, ui/primitives, fields, EmptyArt, motion and feedback.
- `src/hooks/use-motion-preference.tsx`, `src/hooks/use-solid-surface.ts`, `src/constants/theme.ts` and `src/services/workspace.tsx` provide preferences, timings, notice metadata and guarded refresh.
- `tests/navigation.test.mjs`, `tests/auth-flow.test.mjs` and `tests/workspace-harness.mjs` exercise gesture logic and support the new native wrappers in the test doubles.

## Verification on 20 December 2026

| Check | Result |
| --- | --- |
| Node application suite using local Supabase | 64 passed, 0 failed, 0 skipped |
| Navigation subset included above | 5 passed, including cancellation, reversals, prevented events and reduced motion |
| TypeScript and Expo lint | Both passed |
| Expo dependency compatibility | Up to date |
| Expo Doctor | 20 of 20 checks passed |
| Git whitespace validation | Passed |
| Expo Go manifests and development bundles on the LAN | iOS and Android both returned HTTP 200 and used the local backend |

Gesture tests invoke the callbacks with simulated touch coordinates and mocked native handlers. They cannot establish frame rate, hardware haptics, OS gesture arbitration or actual glass rendering. No physical device was tested. The install reported six moderate npm audit findings. No forced major upgrades were applied. The test run also produced non-failing module-format and React test scheduling warnings.

Resolved versions are Expo 58.1.4, @expo/ui 58.2.0, expo-router 58.1.1, expo-sqlite 58.0.19, expo-status-bar 58.0.6, React Native 0.88.2, react-native-screens 4.31.0 and react-native-worklets 0.13.3.
