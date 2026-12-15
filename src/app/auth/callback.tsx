import { useEffect, useMemo, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function AuthCallback() {
  const linkingUrl = Linking.useLinkingURL();
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const [initialUrl, setInitialUrl] = useState<string | null>(null);
  const { handleAuthUrl } = useAuth();
  const handled = useRef<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (linkingUrl) return;
    void Linking.getInitialURL().then((value) => {
      if (value) setInitialUrl(value);
    });
  }, [linkingUrl]);
  const routeUrl = useMemo(() => {
    const entries = Object.entries(params).flatMap(([key, value]) =>
      (Array.isArray(value) ? value : [value]).map((item) => [key, item]),
    );
    const callbackKeys = new Set(['code', 'type', 'access_token', 'refresh_token', 'token_hash', 'error', 'error_code', 'error_description', 'error_uri', 'expires_in', 'expires_at', 'token_type']);
    const callbackEntries = entries.filter(([key]) => callbackKeys.has(key));
    if (!callbackEntries.length) return null;
    return `${Linking.createURL('auth/callback')}?${new URLSearchParams(callbackEntries).toString()}`;
  }, [params]);
  const url = routeUrl ?? linkingUrl ?? initialUrl;
  useEffect(() => {
    if (!url || handled.current === url) return;
    handled.current = url;
    void handleAuthUrl(url).then((result) => {
      Linking.clearInitialURL();
      if (result.error) {
        setError(result.error);
        return;
      }
      // Successful navigation is handled by auth state and the protected root navigator.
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
