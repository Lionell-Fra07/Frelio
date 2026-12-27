import { useEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { authRedirectUrl, useAuth } from '@/services/auth';
import { nextAuthCallback, routeCallbackUrl, traceAuthFields } from '@/services/auth-callback';
import { useWorkspace } from '@/services/workspace';

export default function AuthCallback() {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const routeUrl = routeCallbackUrl(authRedirectUrl(), params);
  const { handleAuthUrl, incomingUrl, session, status, recoveryPending } = useAuth();
  const { ready, loadError, retry } = useWorkspace();
  const handled = useRef<string | null>(null);
  const [waiting, setWaiting] = useState(true);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');
  // Router may restore the initial fragment while hydrating the route.
  useEffect(() => {
    if (!error && !complete) return;
    if (typeof window !== 'undefined' && window.location?.pathname === '/auth/callback') {
      window.history.replaceState(window.history.state, '', '/auth/callback');
    }
  }, [error, complete]);
  useEffect(() => {
    if (__DEV__) console.info('[Frelio auth] callback reached');
  }, []);
  useEffect(() => {
    traceAuthFields('route', routeUrl);
  }, [routeUrl]);
  useEffect(() => {
    if (incomingUrl === undefined) {
      if (__DEV__) console.info('[Frelio auth] selection awaiting-initial');
      return;
    }
    const callback = nextAuthCallback([incomingUrl, routeUrl], handled.current, !!session);
    if (!callback) {
      if (__DEV__) console.info('[Frelio auth] selection',
        handled.current ? 'already-handled' : 'no-complete-payload');
      return;
    }
    handled.current = callback.key;
    if (typeof window !== 'undefined' && window.location?.pathname === '/auth/callback') {
      window.history.replaceState(window.history.state, '', '/auth/callback');
    }
    if (__DEV__) console.info('[Frelio auth] payload', callback.kind);
    setWaiting(false);
    setComplete(false);
    setError('');
    void handleAuthUrl(callback.url).then(result => {
      if (handled.current !== callback.key) return;
      Linking.clearInitialURL();
      if (__DEV__) console.info('[Frelio auth] exchange', result.error ? 'failed' : result.type);
      if (result.error) setError(result.error);
      else setComplete(true);
    });
  }, [handleAuthUrl, incomingUrl, routeUrl, session]);
  useEffect(() => {
    if (!complete || !session || status !== 'authenticated' || !ready) return;
    const timer = setTimeout(() => router.replace((recoveryPending ? '/reset-password' : '/') as Href), 0);
    return () => clearTimeout(timer);
  }, [complete, ready, recoveryPending, session, status]);
  return (
    <AuthShell title={error ? 'Finish signing in' : 'Finishing up'}
      subtitle={error ? 'Choose the next step for your email link.' : 'Frelio is securely completing your authentication request.'}>
      {waiting ? <T>Waiting for an authentication link. Open the newest email to continue.</T>
        : !error && !loadError && <T>One moment while we validate the link.</T>}
      <AuthMessage message={error} />
      {!!error && <T>Confirming your email? Go back to sign in and try your password. If you still need verification, request a new email. For a password reset, start again in the same browser or app.</T>}
      {complete && loadError && <Button label="Retry opening workspace" onPress={retry} />}
      {(waiting || !!error) && (session
        ? <Button label="Return to workspace" onPress={() => router.replace(recoveryPending ? '/reset-password' : '/')} />
        : <Button label="Back to sign in" onPress={() => router.replace('/sign-in' as Href)} />)}
    </AuthShell>
  );
}
