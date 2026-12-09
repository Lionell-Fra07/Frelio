import { useState } from 'react';
import { router, type Href } from 'expo-router';
import { Button } from '@/components/ui/primitives';
import { Field } from '@/components/ui/fields';
import { AuthFooter, AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function ForgotPassword() {
  const { resetPasswordForEmail, configured } = useAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (loading) return;
    setMessage('');
    setError('');
    if (!configured) {
      setError('Authentication is not configured for this build.');
      return;
    }
    setLoading(true);
    const result = await resetPasswordForEmail(email);
    setLoading(false);
    if (result.error) setError(result.error);
    else setMessage('If an account exists for this email, a password reset link is on its way.');
  };
  return (
    <AuthShell title="Reset your password" subtitle="We will send a secure link to your email address.">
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
      <AuthMessage message={error} />
      <AuthMessage message={message} success />
      <Button label="Send reset link" onPress={submit} loading={loading} disabled={loading} />
      <AuthFooter prompt="Remembered your password?" action="Back to sign in" onPress={() => router.replace('/sign-in' as Href)} />
    </AuthShell>
  );
}
