import { useState } from 'react';
import { Platform } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { AuthFooter, AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function VerifyEmail() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const { resendVerificationEmail, refreshSession } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const resend = async () => {
    if (loading) return;
    setLoading(true);
    setMessage('');
    setError('');
    const result = await resendVerificationEmail(email);
    setLoading(false);
    if (result.error) setError(result.error);
    else setMessage('A new verification link has been sent.');
  };
  const check = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    const result = await refreshSession();
    setLoading(false);
    if (result.error) setError(result.error);
    else if (result.session) setMessage('Your email is verified. Opening Frelio…');
    else setMessage('If you opened the confirmation link, go back to sign in and enter your password.');
  };
  return (
    <AuthShell title="Check your email" subtitle="Verify your email address to finish setting up Frelio.">
      <T>
        We sent a verification link to {email || 'your email address'}. {Platform.OS === 'web'
          ? 'Open the newest link to sign in where you open it. Keep the link private.'
          : 'Open it on this device in Frelio.'}
      </T>
      <AuthMessage message={error} />
      <AuthMessage message={message} success />
      <Button label="I verified my email" onPress={check} loading={loading} disabled={loading} />
      <Button label="Resend verification email" onPress={resend} loading={loading} disabled={loading} secondary />
      <AuthFooter prompt="Already verified?" action="Back to sign in" onPress={() => router.replace('/sign-in' as Href)} />
    </AuthShell>
  );
}
