import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Button, T, Tap, layout } from '@/components/ui/primitives';
import { radii, sizes } from '@/constants/theme';
import { usePalette } from '@/hooks/use-theme';
import { enabledProviders, supabase } from '@/config/supabase';
import { authRedirectUrl, isValidCallbackUrl } from '@/services/auth';
import { authParams } from '@/services/auth-callback';

const providers = { google: 'Google', github: 'GitHub', apple: 'Apple' };
type Provider = keyof typeof providers;

export function SocialLogin({ disabled, setBusy, setError }: {
  disabled: boolean;
  setBusy: (busy: boolean) => void;
  setError: (message: string) => void;
}) {
  const p = usePalette();
  const [active, setActive] = useState<Provider | null>(null);
  const [available, setAvailable] = useState<Provider[]>([]);
  useEffect(() => {
    if (!__DEV__ || process.env.EXPO_PUBLIC_DEV_SOCIAL_AUTH !== 'true' ||
        /^exps?:/.test(authRedirectUrl())) return;
    const controller = new AbortController();
    enabledProviders(controller.signal).then(settings => {
      setAvailable((Object.keys(providers) as Provider[]).filter(key => settings[key] === true));
    }).catch(() => {
      // Email sign-in stays available if the settings request fails.
    });
    return () => controller.abort();
  }, []);

  async function start(provider: Provider) {
    if (disabled || active || !supabase) return;
    setError('');
    setBusy(true);
    setActive(provider);
    try {
      const redirectTo = authRedirectUrl();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
      });
      if (error || !data.url) throw new Error();
      if (Platform.OS === 'web') return;
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      if (!isValidCallbackUrl(result.url)) throw new Error();
      // Android already delivers the deep link to Expo Router. iOS returns it here.
      if (Platform.OS === 'ios') {
        const { code, error, error_description } = authParams(result.url);
        if (error || error_description || !code) throw new Error();
        router.replace({ pathname: '/auth/callback', params: { code } });
      }
    } catch {
      setError('Could not sign in with ' + providers[provider] + '. Please try again.');
    } finally {
      setActive(null);
      setBusy(false);
    }
  }

  if (!available.length) return null;
  return (
    <>
      {available.map(provider => provider === 'google' ? (
        <Tap
          key={provider}
          label="Continue with Google"
          busy={active === provider}
          disabled={disabled || !!active}
          onPress={() => void start(provider)}
          style={[layout.row, {
            justifyContent: 'center', backgroundColor: '#FFFFFF',
            borderColor: '#747775', borderWidth: 1, borderRadius: radii.field,
            minHeight: sizes.control, paddingHorizontal: 12, paddingVertical: 10,
          }]}
        >
          {active === provider ? (
            <ActivityIndicator size="small" color="#1F1F1F" />
          ) : (
            // Google's 44pt iOS asset includes a button frame. Show its central 20pt mark.
            <View style={{ width: 22, height: 22, overflow: 'hidden' }}>
              <Image source={require('../../../assets/images/google-signin.png')}
                accessible={false} style={{ width: 44, height: 44, left: -11, top: -11 }} />
            </View>
          )}
          <T variant="label" color="#1F1F1F">Continue with Google</T>
        </Tap>
      ) : (
        <Button key={provider} secondary label={'Continue with ' + providers[provider]}
          onPress={() => void start(provider)} disabled={disabled || !!active} loading={active === provider} />
      ))}
      <View style={layout.row}>
        <View style={{ flex: 1, height: 1, backgroundColor: p.border }} />
        <T muted variant="small">or use email</T>
        <View style={{ flex: 1, height: 1, backgroundColor: p.border }} />
      </View>
    </>
  );
}
