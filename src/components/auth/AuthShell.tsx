import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
import { Card, Header, Screen, T, Tap, layout } from '@/components/ui/primitives';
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
      <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', overflow: 'hidden',
        paddingVertical: 24, alignItems: 'center', backgroundColor: p.brand, borderRadius: 24 }}>
        <View style={{ position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 27,
          borderColor: p.mint + '14', top: -80, right: -46 }} />
        <Wordmark dark />
      </View>
      <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', gap: 20 }}>
        <Header title={title} subtitle={subtitle} />
        <Card style={{ gap: 16 }}>{children}</Card>
        {footer}
      </View>
    </Screen>
  );
}

export function AuthMessage({ message, success = false }: { message?: string; success?: boolean }) {
  const p = usePalette();
  if (!message) return null;
  return (
    <Animated.View entering={FadeInDown.duration(170).reduceMotion(ReduceMotion.System)}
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
