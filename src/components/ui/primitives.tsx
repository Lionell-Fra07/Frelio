import type { ReactNode } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type TextProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
import { type as typography } from '@/constants/theme';
import { Icon, type IconName } from './Icon';

export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stack: { gap: 12 },
  section: { gap: 16 },
  flex: { flex: 1, minWidth: 0 },
});
export function T({
  variant = 'body',
  muted,
  color,
  style,
  ...rest
}: TextProps & { variant?: keyof typeof typography; muted?: boolean; color?: string }) {
  const p = usePalette();
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        { color: color ?? (muted ? p.muted : p.ink), flexShrink: 1 },
        style,
      ]}
    />
  );
}
export function Tap({
  onPress,
  label,
  children,
  style,
  selected,
  role = 'button',
  checked,
  disabled = false,
}: {
  onPress: () => void;
  label?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  role?: 'button' | 'checkbox' | 'tab';
  checked?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ selected, checked, disabled }}
      aria-selected={selected}
      aria-checked={checked}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [style, !disabled && pressed && { opacity: 0.72 }, disabled && { opacity: 0.55 }]}
    >
      {children}
    </Pressable>
  );
}
export function Button({
  label,
  onPress,
  icon,
  secondary,
  danger,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  const p = usePalette();
  const color = danger ? p.danger : secondary ? p.ink : '#FFFFFF';
  return (
    <Tap
      label={loading ? 'Please wait' : label}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        layout.row,
        {
          justifyContent: 'center',
          backgroundColor: danger ? p.rose : secondary ? p.surface : '#185F54',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: secondary ? p.border : 'transparent',
          minHeight: 46,
          paddingVertical: 10,
          paddingHorizontal: 16,
        },
      ]}
    >
      {icon && !loading && <Icon name={icon} size={17} color={color} />}
      <T color={color} variant="label">
        {loading ? 'Please wait…' : label}
      </T>
    </Tap>
  );
}
export function IconButton({
  icon,
  label,
  onPress,
  dot,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  dot?: boolean;
}) {
  const p = usePalette();
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: p.border,
        backgroundColor: p.surface,
      }}
    >
      <Icon name={icon} />
      {dot && (
        <View
          style={{
            position: 'absolute',
            top: 10,
            right: 12,
            backgroundColor: p.chart,
            width: 7,
            height: 7,
            borderRadius: 4,
          }}
        />
      )}
    </Tap>
  );
}
export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const p = usePalette();
  const initials =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((v) => v[0])
      .join('')
      .toUpperCase() || 'F';
  return (
    <View
      style={{
        height: size,
        width: size,
        borderRadius: size / 2,
        backgroundColor: p.tint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T color={p.teal} variant="heading">
        {initials}
      </T>
    </View>
  );
}
export function Card({
  children,
  style,
  onPress,
  label,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  label?: string;
}) {
  const p = usePalette();
  const base: ViewStyle = {
    backgroundColor: p.surface,
    borderColor: p.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  };
  return onPress ? (
    <Tap label={label} onPress={onPress} style={[base, style]}>
      {children}
    </Tap>
  ) : (
    <View style={[base, style]}>{children}</View>
  );
}
export function Header({
  title,
  subtitle,
  action,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <View style={layout.between}>
      <View style={[layout.flex, { gap: 4 }]}>
        {eyebrow && (
          <T variant="micro" muted>
            {eyebrow.toUpperCase()}
          </T>
        )}
        <T accessibilityRole="header" variant="title">
          {title}
        </T>
        {subtitle && <T muted>{subtitle}</T>}
      </View>
      {action}
    </View>
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const p = usePalette();
  return (
    <View style={layout.between}>
      <T variant="section" accessibilityRole="header">
        {title}
      </T>
      {action && onPress && (
        <Tap onPress={onPress} style={[layout.row, { minHeight: 44, gap: 4 }]}>
          <T variant="label" color={p.teal}>
            {action}
          </T>
          <Icon name="right" size={15} color={p.teal} />
        </Tap>
      )}
    </View>
  );
}
export function back(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
export function Back({ fallback }: { fallback?: Href }) {
  const { state } = useWorkspace();
  const p = usePalette();
  return (
    <View style={layout.row}>
      <Tap
        label="Go back"
        onPress={() => back(fallback)}
        style={[layout.row, { alignSelf: 'flex-start', minHeight: 44 }]}
      >
        <Icon name="back" size={16} />
        <T variant="label">Back</T>
      </Tap>
      {state.mode === 'demo' && (
        <T variant="small" color={p.teal}>
          Demo workspace
        </T>
      )}
    </View>
  );
}
function useFrame(detail: boolean) {
  const { width } = useWindowDimensions();
  return {
    width: '100%',
    maxWidth: detail ? 800 : 1460,
    alignSelf: 'center',
    paddingHorizontal: width < 380 ? 14 : width < 760 ? 20 : 34,
    paddingTop: width < 760 ? 16 : 28,
    paddingBottom: 36,
    gap: 20,
  } as const;
}
export function Screen({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  const p = usePalette(),
    content = useFrame(detail);
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: p.bg }}
      edges={detail ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={content}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function ListScreen<TItem extends { id: string }>({
  header,
  data,
  render,
  empty,
  grid = false,
}: {
  grid?: boolean;
  header: ReactNode;
  data: TItem[];
  render: (v: TItem) => ReactNode;
  empty: ReactNode;
}) {
  const p = usePalette(),
    frame = useFrame(false),
    { width } = useWindowDimensions();
  const columns = grid && width >= 780 ? (width >= 1420 ? 3 : 2) : 1;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={['top', 'left', 'right']}>
      <FlatList
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
        keyboardShouldPersistTaps="handled"
        data={data}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{ ...frame, gap: 12 }}
        ListHeaderComponent={<View style={[layout.section, { marginBottom: 5 }]}>{header}</View>}
        renderItem={({ item }) => (
          <View
            style={{
              flex: 1,
              minWidth: 0,
              maxWidth: columns === 3 ? '33%' : columns === 2 ? '50%' : '100%',
            }}
          >
            {render(item)}
          </View>
        )}
        ListEmptyComponent={<>{empty}</>}
      />
    </SafeAreaView>
  );
}
export function Empty({
  icon = 'layers',
  title,
  body,
  action,
  onPress,
}: {
  icon?: IconName;
  title: string;
  body: string;
  action?: string;
  onPress?: () => void;
}) {
  const p = usePalette();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Icon name={icon} color={p.teal} size={28} />
      <T variant="heading">{title}</T>
      <T muted style={{ textAlign: 'center', maxWidth: 350 }}>
        {body}
      </T>
      {action && onPress && <Button label={action} onPress={onPress} secondary />}
    </Card>
  );
}
export function Badge({ value }: { value: string }) {
  const p = usePalette();
  const [bg, fg] = ['High', 'Overdue'].includes(value)
    ? [p.rose, p.danger]
    : ['On hold', 'Sent'].includes(value)
      ? [p.sand, p.amber]
      : ['Paid', 'Active', 'Completed'].includes(value)
        ? [p.tint, p.teal]
        : [p.mist, p.blue];
  return (
    <View
      style={[
        layout.row,
        {
          alignSelf: 'flex-start',
          gap: 5,
          backgroundColor: bg,
          borderRadius: 20,
          paddingHorizontal: 9,
          paddingVertical: 4,
        },
      ]}
    >
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: fg }} />
      <T variant="small" color={fg}>
        {value}
      </T>
    </View>
  );
}
export function Choices<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly V[];
  value: V;
  onChange: (v: V) => void;
}) {
  const p = usePalette();
  return (
    <View style={layout.wrap}>
      {options.map((v) => (
        <Tap
          key={v}
          onPress={() => onChange(v)}
          selected={v === value}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            borderRadius: 12,
            paddingHorizontal: 13,
            backgroundColor: v === value ? p.ink : p.surface,
            borderColor: v === value ? p.ink : p.border,
            borderWidth: 1,
          }}
        >
          <T variant="label" color={v === value ? p.bg : p.muted}>
            {v}
          </T>
        </Tap>
      ))}
    </View>
  );
}
export function Row({
  icon,
  title,
  sub,
  end,
  onPress,
}: {
  icon?: IconName;
  title: string;
  sub?: string;
  end?: ReactNode;
  onPress?: () => void;
}) {
  const p = usePalette();
  const children = (
    <>
      {icon && (
        <View style={{ padding: 10, borderRadius: 12, backgroundColor: p.inset }}>
          <Icon name={icon} size={18} />
        </View>
      )}
      <View style={layout.flex}>
        <T variant="label">{title}</T>
        {!!sub && (
          <T variant="small" muted>
            {sub}
          </T>
        )}
      </View>
      {end}
      {onPress && <Icon name="right" size={16} color={p.muted} />}
    </>
  );
  return onPress ? (
    <Tap onPress={onPress} style={[layout.row, { minHeight: 48 }]}>
      {children}
    </Tap>
  ) : (
    <View style={[layout.row, { minHeight: 44 }]}>{children}</View>
  );
}
export function Missing({ title = 'Record unavailable' }: { title?: string }) {
  return (
    <Screen detail>
      <Back />
      <Empty
        title={title}
        body="This record may have been removed or belong to another workspace."
        action="Open dashboard"
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}
