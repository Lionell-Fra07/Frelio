import { useEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { router, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function AuthCallback() {
  const url = Linking.useLinkingURL();
  const { handleAuthUrl } = useAuth();
  const handled = useRef<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!url || handled.current === url) return;
    handled.current = url;
    void handleAuthUrl(url).then((result) => {
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.type === 'recovery') router.replace('/reset-password' as Href);
      else if (result.type === 'verified') router.replace('/');
      else router.replace('/sign-in' as Href);
    });
  }, [handleAuthUrl, url]);
  return (
    <AuthShell title="Finishing up" subtitle="Frelio is securely completing your authentication request.">
      {url ? <T>One moment while we validate the link.</T> : <T>Waiting for an authentication link.</T>}
      <AuthMessage message={error} />
      {!!error && <Button label="Back to sign in" onPress={() => router.replace('/sign-in' as Href)} />}
    </AuthShell>
  );
}
