import 'expo-sqlite/localStorage/install';
import 'react-native-url-polyfill/auto';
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

const supabaseUrl = readSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);

// Keep compatibility with the existing local .env while supporting the example name.
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim() || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const authStorage = typeof localStorage === 'undefined' ? undefined : localStorage;

export const supabase =
  supabaseUrl && supabasePublishableKey && !supabasePublishableKey.startsWith('<')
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
