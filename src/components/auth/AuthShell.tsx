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
  return (
    <Screen detail>
      <View style={{ alignItems: 'center', paddingTop: 12, paddingBottom: 8 }}>
        <Wordmark />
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
    <View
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
    </View>
  );
}

export function AuthFooter({ prompt, action, onPress }: { prompt: string; action: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <View style={[layout.row, { justifyContent: 'center', flexWrap: 'wrap' }]}>
      <T muted>{prompt}</T>
      <Tap label={action} onPress={onPress} style={{ paddingVertical: 8, paddingHorizontal: 2 }}>
        <T color={p.teal} variant="label">
          {action}
        </T>
      </Tap>
    </View>
  );
}
