import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useState } from 'react';
import { Back, Button, Header, Screen, T, layout } from '@/components/ui/primitives';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
export function FormLayout({
  title,
  children,
  save,
  saving = false,
  workspaceLabel,
  label = 'Save changes',
  extra,
  error,
}: {
  title: string;
  children: ReactNode;
  save: () => void;
  saving?: boolean;
  workspaceLabel?: string;
  label?: string;
  extra?: ReactNode;
  error?: boolean;
}) {
  const p = usePalette(),
    { state } = useWorkspace();
  return (
    <Screen detail>
      <Back />
      <Header
        title={title}
        eyebrow={state.mode === 'demo' ? 'Demo workspace' : workspaceLabel ?? 'Local workspace'}
      />
      <View style={{ gap: 16 }}>{children}</View>
      {error && (
        <T accessibilityRole="alert" color={p.danger}>
          Check the highlighted fields before saving.
        </T>
      )}
      <View style={layout.stack}>
        <Button label={label} icon="check" onPress={save} loading={saving} />
        {extra}
      </View>
    </Screen>
  );
}
export function useDraft<T extends object>(initial: T) {
  const [draft, setDraft] = useState<T>(initial),
    [errors, setErrors] = useState<Record<string, string>>({});
  function field<K extends keyof T>(key: K, value: T[K]) {
    setDraft((s) => ({ ...s, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  }
  return { draft, field, errors, setErrors };
}
export const emailOK = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export function decimal(v: string, places = 2) {
  const normalized = v.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized) || (normalized.split('.')[1]?.length ?? 0) > places)
    return NaN;
  const n = Number(normalized);
  return Number.isFinite(n) && n <= 999999999 ? n : NaN;
}
