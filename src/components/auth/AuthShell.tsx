import {router} from 'expo-router';
import { rise, appear } from '@/components/ui/motion';
import Animated from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
import { Card, Screen, T, Tap, layout } from '@/components/ui/primitives';
import { usePalette } from '@/hooks/use-theme';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const p = usePalette();
  return (
    <Screen detail>
      <Animated.View entering={appear} style={{ width: '100%', maxWidth: 500, alignSelf: 'center', gap: 14 }}>
        <View style={{ overflow: 'hidden', padding: 20, gap: 18, backgroundColor: p.brand, borderRadius: 24 }}>
          {[164, 222, 280].map(size => (
            <View key={size} pointerEvents="none" style={{
              position: 'absolute', width: size, height: size, borderRadius: size / 2,
              borderWidth: 18, borderColor: p.mint + '12', right: 18 - size / 2, top: 6 - size / 2,
            }} />
          ))}
          <Wordmark dark />
          <View style={{ gap: 4 }}>
            <T accessibilityRole="header" variant="title" color="#F3FAF7">{title}</T>
            <T color="#C6E2DC">{subtitle}</T>
          </View>
        </View>
        <Card style={{ gap: 14, padding: 18 }}>{children}</Card>
        {footer}
        <View style={[layout.row,{justifyContent:'center',gap:18}]}>
        <Tap label="Privacy policy" onPress={()=>router.push('/legal')} style={{minHeight:44}}><T muted>Privacy policy</T></Tap>
        <Tap label="Terms of service" onPress={()=>router.push('/legal?page=terms')} style={{minHeight:44}}><T muted>Terms of service</T></Tap>
        </View>
      </Animated.View>
    </Screen>
  );
}

export function AuthMessage({ message, success = false }: { message?: string; success?: boolean }) {
  const p = usePalette();
  if (!message) return null;
  return (
    <Animated.View entering={rise}
      accessibilityRole="alert"
      style={{
        backgroundColor: success ? p.tint : p.rose,
        borderRadius: 12,
        padding: 12,
      }}
    >
      <T color={success ? p.teal : p.danger} variant="small">
        {message}
      </T>
    </Animated.View>
  );
}

export function AuthFooter({ prompt, action, onPress }: { prompt: string; action: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <View style={[layout.row, { justifyContent: 'center', flexWrap: 'wrap' }]}>
      <T muted>{prompt}</T>
      <Tap label={action} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 }}>
        <T color={p.teal} variant="label">
          {action}
        </T>
      </Tap>
    </View>
  );
}
