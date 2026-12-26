import { MotionProvider, useMotionPreference } from '@/hooks/use-motion-preference';
import { feedback } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/Icon';
import { motion, shadows } from '@/constants/theme';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { router, Stack, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { ZoomIn, FadeInUp, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { WorkspaceProvider, useWorkspace } from '@/services/workspace';
import { AuthProvider, isValidCallbackUrl, useAuth } from '@/services/auth';
import { useDarkMode, usePalette } from '@/hooks/use-theme';
import { Button, Skeleton, T, layout } from '@/components/ui/primitives';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
export const unstable_settings = { anchor: '(tabs)' };
function Recovery() {
  const {recoverCache, retry}=useWorkspace();
  const {signOut}=useAuth();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function run(action:()=>Promise<string|null>){
    if(busy)return;
    setBusy(true);
    try {setMessage(await action()??'')} catch {setMessage('Could not complete the request. Please retry.')}
    finally {setBusy(false)}
  }
  return <ScrollView contentContainerStyle={{gap:16}}>
    <T variant="heading">Couldn’t open your workspace</T>
    <T>Unlock your device and check available storage, then retry. If this continues, save a separate copy on this device and reopen with synced personal records.</T>
    <T>Demo data and unsynced edits will stay in the recovery copy. Recovery may require support and is not guaranteed. Do not uninstall.</T>
    {!!message && <T accessibilityRole="alert">{message}</T>}
    <Button label="Retry" disabled={busy} onPress={retry}/>
    <Button label="Keep copy and reopen" disabled={busy} onPress={()=>run(recoverCache)}/>
    <Button label="Sign out" disabled={busy} onPress={()=>run(async()=>(await signOut()).error)}/>
  </ScrollView>;
}

function Navigation() {
  const { status, recoveryPending, incomingUrl, session } = useAuth(),
    { ready, loadError, saveError, notice, noticeId, noticeKind, retry } = useWorkspace(),
    p = usePalette(),
    dark = useDarkMode(),
    insets = useSafeAreaInsets(),
    reduce = useMotionPreference();
  const milestone = noticeKind === 'completed' || noticeKind === 'paid';
  useEffect(() => {
    if (notice && (noticeKind === 'saved' || milestone)) feedback('success');
  }, [notice, noticeId, noticeKind, milestone]);
  const pathname = usePathname();
  const onCallback = pathname === '/auth/callback';
  const needsCallback = !!incomingUrl && isValidCallbackUrl(incomingUrl);
  const [loaded, fontError] = useFonts({
    DMRegular: DMSans_400Regular,
    DMMedium: DMSans_500Medium,
    DMBold: DMSans_700Bold,
  });
  useEffect(() => {
    if (!__DEV__) return;
    const route =
      ['/', '/sign-in', '/verify-email', '/auth/callback', '/reset-password', '/onboarding'].find(
        (path) => path === pathname,
      ) ?? 'other';
    console.info('[Frelio auth] route', route, 'session', !!session, 'status', status);
  }, [pathname, session, status]);
  useEffect(() => {
    if (onCallback) return;
    if (needsCallback) {
      // Let Router handle the link first. Recover only if it left us on another screen.
      const timer = setTimeout(() => router.replace('/auth/callback' as Href), 0);
      return () => clearTimeout(timer);
    }
    if (status !== 'authenticated' || !ready || (!loaded && !fontError)) return;
    if (recoveryPending && pathname !== '/reset-password') {
      const timer = setTimeout(() => router.replace('/reset-password' as Href), 0);
      return () => clearTimeout(timer);
    }
    if (!recoveryPending && pathname === '/reset-password') {
      const timer = setTimeout(() => router.replace('/' as Href), 0);
      return () => clearTimeout(timer);
    }
  }, [fontError, loaded, needsCallback, onCallback, pathname, ready, recoveryPending, status]);
  if (
    ((!needsCallback && !onCallback) || (loadError && status === 'authenticated')) &&
    (status === 'loading' || (status === 'authenticated' && !ready) || (!loaded && !fontError))
  )
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: p.bg,
          padding: 24,
          paddingTop: insets.top + 36,
          gap: 20,
        }}
      >
        <Wordmark />
        {loadError ? <Recovery/> : (
          <Skeleton
            label={status === 'loading' ? 'Checking your session…' : 'Opening your workspace…'}
          />
        )}
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: p.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: p.bg },
          animation: reduce ? 'none' : 'default',
        }}
      >
        <Stack.Protected guard={status === 'authenticated'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="deadlines" />
          <Stack.Screen name="settings/[section]" />
          <Stack.Screen
            name="edit/[kind]"
            options={{ animation: reduce ? 'none' : 'slide_from_bottom' }}
          />
          <Stack.Screen name="project/[id]" />
          <Stack.Screen name="client/[id]" />
          <Stack.Screen name="invoice/[id]" />
          <Stack.Screen name="task/[id]" />
          <Stack.Screen name="more" />
        </Stack.Protected>
        <Stack.Protected guard={status !== 'authenticated'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Screen name="legal" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="reset-password" />
      </Stack>
      {saveError && (
        <View style={[layout.between, { backgroundColor: p.rose, padding: 12 }]}>
          <T color={p.danger}>Changes are in memory. Local storage is unavailable.</T>
          <Button label="Retry save" onPress={retry} />
        </View>
      )}
      {!!notice && (
        <Animated.View
          key={noticeId}
          entering={FadeInUp.duration(motion.normal).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          pointerEvents="none"
          style={{
            position: 'absolute',
            ...shadows.bar,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            bottom: insets.bottom + 96,
            alignSelf: 'center',
            maxWidth: '90%',
            paddingVertical: 10,
            paddingHorizontal: 18,
            borderRadius: 14,
            backgroundColor: milestone ? p.brand : p.primary,
            borderWidth: 1,
            borderColor: milestone ? p.mint : 'transparent',
          }}
        >
          {noticeKind !== 'info' && (
            <Animated.View
              entering={ZoomIn.duration(milestone ? motion.reveal : motion.quick).reduceMotion(
                ReduceMotion.System,
              )}
            >
              <Icon
                name={
                  noticeKind === 'completed' ? 'flag' : noticeKind === 'deleted' ? 'trash' : 'check'
                }
                size={milestone ? 23 : 18}
                color={milestone ? p.mint : p.onPrimary}
              />
            </Animated.View>
          )}
          <T
            accessibilityLiveRegion="polite"
            color={milestone ? '#FFFFFF' : p.onPrimary}
            variant="label"
          >
            {notice}
          </T>
        </Animated.View>
      )}
    </View>
  );
}
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <MotionProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <Navigation />
          </WorkspaceProvider>
        </AuthProvider>
      </MotionProvider>
    </GestureHandlerRootView>
  );
}
