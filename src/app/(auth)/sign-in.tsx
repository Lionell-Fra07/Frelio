import { SocialLogin } from '@/components/auth/SocialLogin';
import { useState } from 'react';
import { router, type Href } from 'expo-router';
import { Button, T, Tap, layout } from '@/components/ui/primitives';
import { Field } from '@/components/ui/fields';
import { AuthFooter, AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';
import { usePalette } from '@/hooks/use-theme';

export default function SignIn() {
  const { signIn, configured } = useAuth();
  const p = usePalette();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const submit = async () => {
    if (loading || socialBusy) return;
    setError('');
    if (!configured) {
      setError('Authentication is not configured for this build.');
      return;
    }
    setLoading(true);
    const result = await signIn(email, password);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
  };
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your workspace."
      footer={<AuthFooter prompt="New to Frelio?" action="Create an account" onPress={() => router.push('/sign-up' as Href)} />}
    >
      <SocialLogin disabled={loading} setBusy={setSocialBusy} setError={setError} />
      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@example.com"
        editable={!loading}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoComplete="password"
        secureTextEntry
        textContentType="password"
        editable={!loading}
      />
      <AuthMessage message={error} />
      {error.toLowerCase().includes('verify') && (
        <Tap
          label="Resend verification email"
          onPress={() => router.push({ pathname: '/verify-email', params: { email } } as unknown as Href)}
          style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
        >
          <T color={p.teal} variant="label">
            Resend verification email
          </T>
        </Tap>
      )}
      <Button label="Sign in" onPress={submit} loading={loading} disabled={loading || socialBusy} />
      <Tap
        label="Forgot password"
        onPress={() => router.push('/forgot-password' as Href)}
        style={[layout.row, { justifyContent: 'center', minHeight: 44, marginTop: -8 }]}
      >
        <T color={p.teal} variant="label">
          Forgot password?
        </T>
      </Tap>
    </AuthShell>
  );
}
