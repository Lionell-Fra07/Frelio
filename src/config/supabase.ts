import 'expo-sqlite/localStorage/install';
import 'react-native-url-polyfill/auto';
import { sessionStorageAdapter } from '@/services/protected-storage';
import type { Database } from '@/types/database.generated';
import { createClient } from '@supabase/supabase-js';

function readSupabaseUrl(value?: string) {
  const url = value?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (['http:', 'https:'].includes(parsed.protocol) && parsed.hostname && !/[<>]/.test(url)) {
      return url;
    }
  } catch {
    // Keep Expo Router and the unconfigured sign-in screen available.
  }
  console.warn('Invalid EXPO_PUBLIC_SUPABASE_URL. Set the actual Supabase URL and restart Expo.');
  return null;
}

const release = typeof __DEV__ !== 'undefined' && !__DEV__;
const supabaseUrl = readSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);

// Keep compatibility with the existing local .env while supporting the example name.
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
// A production-mode bundle outside a named release environment stays disconnected.
const allowedEnvironment = !release ||
  (['preview', 'production'].includes(process.env.EXPO_PUBLIC_APP_ENV ?? '') &&
    /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(supabaseUrl ?? '') &&
    /^sb_publishable_[A-Za-z0-9_-]+$/.test(supabasePublishableKey ?? ''));
const authStorage = typeof localStorage === 'undefined' ? undefined : sessionStorageAdapter(localStorage);

export const supabase =
  allowedEnvironment && supabaseUrl && supabasePublishableKey && !supabasePublishableKey.startsWith('<')
    ? createClient<Database>(supabaseUrl, supabasePublishableKey, {
        auth: {
          ...(authStorage ? { storage: authStorage } : {}),
          autoRefreshToken: true,
          persistSession: Boolean(authStorage),
          flowType: 'pkce',
          detectSessionInUrl: false,
        },
      })
    : null;

export const isSupabaseConfigured = supabase !== null;

export async function enabledProviders(signal: AbortSignal) {
  if (!supabase || !supabaseUrl || !supabasePublishableKey) return {};
  const response = await fetch(new URL('/auth/v1/settings', supabaseUrl).href, {
    headers: { apikey: supabasePublishableKey },
    signal,
  });
  if (!response.ok) return {};
  const settings = await response.json();
  return (settings.external ?? {}) as Record<string, boolean>;
}

export async function deleteOwnAccount(owner: string, password: string) {
  if (!supabase || !supabaseUrl || !supabasePublishableKey) throw Error('Unavailable');
  const current = await supabase.auth.getUser();
  const email = current.data.user?.email;
  if (!email || current.data.user?.id !== owner) throw Error('Account changed');
  const verifier = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'deletion-verification',
    },
  });
  const verified = await verifier.auth.signInWithPassword({ email, password });
  if (!verified.data.session) return false;
  try {
    if (
      verified.data.user?.id !== owner ||
      (await supabase.auth.getSession()).data.session?.user.id !== owner
    )
      throw Error('Account changed');
    const result = await verifier.functions.invoke('delete-account', {
      body: {},
      timeout: 20000,
      headers: {
        Authorization: 'Bearer ' + verified.data.session.access_token,
        'x-account-id': owner,
        'x-confirm-deletion': 'DELETE',
      },
    });
    if (result.error || result.data?.deleted !== true) throw Error('Unconfirmed');
    return true;
  } finally {
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }
}
