import { feedback } from '@/components/ui/feedback';
import { usePalette } from '@/hooks/use-theme';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { useWorkspace } from '@/services/workspace';
import { assistantEnabled } from '@/services/ai';
import { useAuth } from '@/services/auth';
import { settings } from '@/services/navigation';
import {
  Avatar,
  Back,
  Button,
  Card,
  Choices,
  Header,
  Row,
  Screen,
  Section,
  T,
  layout,
} from '@/components/ui/primitives';
export default function ProfileSettings() {
  const p = usePalette();
  const { state, profile, update, notify } = useWorkspace(),
    demo = state.mode === 'demo';
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const switchMode = () => {
    feedback('selection');
    update((s) => ({ ...s, mode: s.mode === 'demo' ? 'personal' : 'demo', onboarded: true }));
    notify(demo ? 'Personal workspace opened' : 'Demo workspace opened');
  };
  return (
    <Screen detail>
      <Back fallback="/" />
      <Header title="Profile & settings" />
      {state.recoveryCopy && <Card><T>A recovery copy is on this device. If records are missing, keep the app installed and contact support before making changes.</T></Card>}
      <Card>
        <View style={layout.row}>
          <Avatar name={profile.name} size={60} />
          <View style={layout.flex}>
            <T variant="section">{profile.name || 'My profile'}</T>
            <T muted>{profile.title || 'Independent professional'}</T>
          </View>
        </View>
        {!!profile.business && <T variant="label">{profile.business}</T>}
        {!!profile.email && (
          <T muted variant="small">
            {profile.email}
          </T>
        )}
        <Button label="Edit profile" icon="edit" secondary onPress={() => settings('profile')} />
      </Card>
      <Card>
        <Section title="Business & preferences" />
        <Row
          icon="business"
          title="Business settings"
          sub={profile.business || 'Billing contact and address'}
          onPress={() => settings('business')}
        />
        <View style={{ marginLeft: 48, height: 1, backgroundColor: p.border }} />
        <Row
          icon="invoice"
          title="Invoice preferences"
          sub={profile.currency + ' · ' + profile.terms + '-day terms'}
          onPress={() => settings('invoicing')}
        />
        <View style={{ marginLeft: 48, height: 1, backgroundColor: p.border }} />
        <Row
          icon="bell"
          title="Notification preferences"
          sub="Device preferences only. Alerts are unavailable."
          onPress={() => settings('notifications')}
        />
      </Card>
      <Card>
        <Section title="Appearance" />
        <Choices
          options={['System', 'Light', 'Dark'] as const}
          value={state.preferences.appearance}
          onChange={(appearance) =>
            update((s) => ({ ...s, preferences: { ...s.preferences, appearance } }))
          }
        />
      </Card>
      <Card>
        <Section title={demo ? 'Demo workspace' : 'Personal workspace'} />
        <T muted>
          {demo
            ? 'Demo records stay on this device, separate from personal work.'
            : 'Personal business records sync to your account and are cached on this device.'}
        </T>
        <Button
          secondary
          label={demo ? 'Open personal workspace' : 'Explore demo workspace'}
          icon="swap"
          onPress={switchMode}
        />
        <Row title="Workspace introduction" onPress={() => router.push('/onboarding')} />
      </Card>
      <Card>
        <Section title="Support & information" />
        {[
          ['Help and support', 'help'],
          ['Privacy policy', 'privacy'],
          ['Terms of service', 'terms'],
          ['About Frelio', 'about'],
        ].map(([name, key]) => (
          <Row key={key} title={name} onPress={() => settings(key)} />
        ))}
        <T variant="small" muted>
          Frelio · Version {Constants.expoConfig?.version ?? '1.0.0'}
        </T>
      </Card>
      {assistantEnabled && <Card>
        <Section title="AI usage & plans" />
        <T muted>Open the AI tab and tap your remaining requests to see your allowance, reset date and plan options.</T>
      </Card>}
      <Card>
        <Section title="Account" />
        <Row title="Delete account" onPress={() => settings("delete-account")} />
        {!!user?.email && <T muted variant="small">{user.email}</T>}
        {!!signOutError && <T accessibilityRole="alert" color={p.danger} variant="small">{signOutError}</T>}
        <Button
          label="Sign out"
          danger
          loading={signingOut}
          disabled={signingOut}
          onPress={async () => {
            if (signingOut) return;
            setSignOutError('');
            setSigningOut(true);
            const result = await signOut();
            setSigningOut(false);
            if (result.error) setSignOutError(result.error);
          }}
        />
      </Card>
    </Screen>
  );
}
