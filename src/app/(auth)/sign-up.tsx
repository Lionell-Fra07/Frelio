import { useState } from 'react';
import { router, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { Field } from '@/components/ui/fields';
import { AuthFooter, AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function SignUp() {
  const { signUp, configured } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (loading) return;
    setError('');
    if (!configured) {
      setError('Authentication is not configured for this build.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const result = await signUp(email, password, name.trim());
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (!result.session) router.replace({ pathname: '/verify-email', params: { email: email.trim().toLowerCase() } } as unknown as Href);
  };
  return (
    <AuthShell title="Create your account" subtitle="Start organizing your freelance business with Frelio.">
      <Field label="Full name (optional)" value={name} onChangeText={setName} editable={!loading} />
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
        autoComplete="new-password"
        secureTextEntry
        textContentType="newPassword"
        placeholder="At least 8 characters"
        editable={!loading}
      />
      <Field
        label="Confirm password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        textContentType="newPassword"
        editable={!loading}
      />
      <AuthMessage message={error} />
      <T muted variant="small">
        If email confirmation is required, open the link we send to finish signing up.
      </T>
      <Button label="Create account" onPress={submit} loading={loading} disabled={loading} />
      <AuthFooter prompt="Already have an account?" action="Sign in" onPress={() => router.push('/sign-in' as Href)} />
    </AuthShell>
  );
}
