import { useMotionPreference } from '@/hooks/use-motion-preference';
import { useEffect, useState, type ReactNode } from 'react';
import Animated, {
  withSpring,
  withRepeat,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  RefreshControl,
  type LayoutRectangle,
  ActivityIndicator,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
import {
  type as typography,
  radii,
  shadows,
  sizes,
  Spacing,
  contentBottom,
  motion,
} from '@/constants/theme';
import { feedback as playCue } from './feedback';
import { appear, rise, reflow } from './motion';
import { EmptyArt } from './EmptyArt';
import { Icon, type IconName } from './Icon';

const Touchable = Animated.createAnimatedComponent(Pressable);
export function Skeleton({ label }: { label: string }) {
  const p = usePalette();
  const opacity = useSharedValue(1);
  const reduced = useMotionPreference();
  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(withTiming(0.5, { duration: 820 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const pulse = useAnimatedStyle(() => ({ opacity: reduced ? 1 : opacity.value }));
  return (
    <Animated.View
      entering={appear}
      accessible
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={{
        borderRadius: radii.card,
        backgroundColor: p.surface,
        padding: Spacing.four,
        gap: 10,
      }}
    >
      <Animated.View style={[{ gap: 10 }, pulse]}>
        <View style={{ width: '36%', height: 12, borderRadius: 6, backgroundColor: p.inset }} />
        <View style={{ width: '78%', height: 22, borderRadius: 8, backgroundColor: p.inset }} />
      </Animated.View>
      <T muted variant="small">
        {label}
      </T>
    </Animated.View>
  );
}

export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stack: { gap: Spacing.three },
  section: { gap: Spacing.four },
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
  card = false,
  onLayout,
  hint,
  busy,
  bell = false,
  disabled = false,
}: {
  onPress: () => void;
  label?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
  role?: 'button' | 'checkbox' | 'tab';
  checked?: boolean;
  card?: boolean;
  onLayout?: (rect: LayoutRectangle) => void;
  hint?: string;
  busy?: boolean;
  bell?: boolean;
  disabled?: boolean;
}) {
  const down = useSharedValue(0);
  const reduced = useMotionPreference();
  const feedback = useAnimatedStyle(() => ({
    opacity: disabled ? 0.55 : 1 - down.value * (card ? 0.06 : 0.14),
    ...(card && { shadowOpacity: 0.06 + down.value * 0.08, elevation: 1 + down.value * 2 }),
    transform: [
      { scale: reduced ? 1 : 1 - down.value * (card ? 0.015 : 0.038) },
      { rotate: (bell && !reduced ? -9 * down.value : 0) + 'deg' },
    ],
  }));
  return (
    <Touchable
      onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout) : undefined}
      onPressIn={() => {
        down.value = reduced ? 1 : withTiming(1, { duration: motion.press });
      }}
      onPressOut={() => {
        down.value = reduced ? 0 : withSpring(0, motion.spring);
      }}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ selected, checked, disabled, busy }}
      aria-selected={selected}
      aria-checked={checked}
      disabled={disabled}
      onPress={onPress}
      style={[
        style,
        feedback,
        !reduced && {
          transitionProperty: ['backgroundColor', 'borderColor'],
          transitionDuration: motion.quick,
        },
      ]}
    >
      {children}
    </Touchable>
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
  const color = danger ? p.danger : secondary ? p.ink : p.onPrimary;
  return (
    <Tap
      label={loading ? 'Please wait' : label}
      onPress={onPress}
      disabled={disabled || loading}
      busy={loading}
      style={[
        layout.row,
        {
          justifyContent: 'center',
          backgroundColor: danger ? p.rose : secondary ? p.surface : p.primary,
          borderRadius: radii.field,
          borderWidth: 1,
          borderColor: secondary ? p.border : 'transparent',
          minHeight: sizes.control,
          paddingVertical: 10,
          paddingHorizontal: 16,
        },
      ]}
    >
      {loading && (
        <Animated.View entering={appear}>
          <ActivityIndicator color={color} size="small" />
        </Animated.View>
      )}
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
      bell={icon === 'bell'}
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
  const tone = (name.trim().charCodeAt(0) || 0) % 3;
  const [fill, ink] = [
    [p.tint, p.teal],
    [p.mist, p.blue],
    [p.sand, p.amber],
  ][tone];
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
        backgroundColor: fill,
        borderColor: ink + '38',
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T
        color={ink}
        numberOfLines={1}
        adjustsFontSizeToFit
        variant="heading"
        style={{ fontSize: Math.round(size * 0.37) }}
      >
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
  hint,
}: {
  hint?: string;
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
    ...shadows.card,
    borderRadius: radii.card,
    padding: Spacing.four,
    gap: Spacing.three,
  };
  const reduced = useMotionPreference();
  return onPress ? (
    <Tap card label={label} hint={hint} onPress={onPress} style={[base, style]}>
      {children}
    </Tap>
  ) : (
    <Animated.View
      style={[
        base,
        style,
        !reduced && {
          transitionProperty: ['backgroundColor', 'borderColor'],
          transitionDuration: motion.normal,
        },
      ]}
    >
      {children}
    </Animated.View>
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
  const p = usePalette();
  return (
    <View style={layout.between}>
      <View style={[layout.flex, { gap: 5 }]}>
        {eyebrow && (
          <T variant="micro" color={p.teal}>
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
  const { bottom } = useSafeAreaInsets();
  return {
    width: '100%',
    maxWidth: detail ? 800 : 1460,
    alignSelf: 'center',
    paddingHorizontal: width < 380 ? 14 : width < 760 ? 20 : 34,
    paddingTop: width < 760 ? 16 : 28,
    paddingBottom: contentBottom(width, bottom, detail),
    gap: 20,
  } as const;
}
function useRefresh(enabled: boolean) {
  const p = usePalette();
  const {
    state,
    refreshWorkspace,
    clientsLoading,
    projectsLoading,
    invoicesLoading,
    expensesLoading,
  } = useWorkspace();
  const [pulled, setPulled] = useState(false);
  const loading = clientsLoading || projectsLoading || invoicesLoading || expensesLoading;
  if (!loading && pulled) setPulled(false);
  if (!enabled || state.mode !== 'personal' || Platform.OS === 'web') return undefined;
  return (
    <RefreshControl
      refreshing={pulled && loading}
      tintColor={p.teal}
      colors={[p.teal]}
      progressBackgroundColor={p.surface}
      title={pulled ? 'Updating workspace…' : undefined}
      titleColor={p.teal}
      onRefresh={() => {
        if (loading) return;
        setPulled(true);
        refreshWorkspace();
      }}
    />
  );
}

export function Screen({
  children,
  detail = false,
  refresh = false,
}: {
  children: ReactNode;
  detail?: boolean;
  refresh?: boolean;
}) {
  const p = usePalette(),
    content = useFrame(detail),
    refreshControl = useRefresh(refresh);
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: p.bg }}
      edges={detail ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
    >
      <ScrollView
        refreshControl={refreshControl}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={{ bottom: content.paddingBottom }}
        contentContainerStyle={content}
      >
        {children}
      </ScrollView>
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
    refreshControl = useRefresh(true),
    { width } = useWindowDimensions();
  const columns = grid && width >= 780 ? (width >= 1420 ? 3 : 2) : 1;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={['top', 'left', 'right']}>
      <Animated.FlatList<TItem>
        itemLayoutAnimation={columns === 1 ? reflow : undefined}
        refreshControl={refreshControl}
        key={columns}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? { gap: 12 } : undefined}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        scrollIndicatorInsets={{ bottom: frame.paddingBottom }}
        data={data}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{ ...frame, gap: 12 }}
        ListHeaderComponent={<View style={[layout.section, { marginBottom: 5 }]}>{header}</View>}
        renderItem={({ item, index }) => (
          <Animated.View
            entering={index < 8 ? appear : undefined}
            style={{
              flex: 1,
              minWidth: 0,
              maxWidth: columns === 3 ? '33%' : columns === 2 ? '50%' : '100%',
            }}
          >
            {render(item)}
          </Animated.View>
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
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 26, gap: 10 }}>
      <Animated.View entering={rise}>
        <EmptyArt icon={icon} />
      </Animated.View>
      <T variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T muted style={{ textAlign: 'center', maxWidth: 350 }}>
        {body}
      </T>
      {action && onPress && <Button label={action} onPress={onPress} />}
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
    <Animated.View
      key={value}
      entering={appear}
      layout={reflow}
      style={[
        layout.row,
        {
          alignSelf: 'flex-start',
          gap: 5,
          backgroundColor: bg,
          borderRadius: radii.pill,
          paddingHorizontal: 10,
          paddingVertical: 4,
        },
      ]}
    >
      {value === 'Paid' || value === 'Completed' ? (
        <Icon name="check" size={14} color={fg} />
      ) : (
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: fg }} />
      )}
      <T variant="small" color={fg} style={{ fontFamily: 'DMMedium', fontSize: 13 }}>
        {value}
      </T>
    </Animated.View>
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
  const [rects, setRects] = useState(() => new Map<V, LayoutRectangle>());
  const rect = rects.get(value);
  const reduced = useMotionPreference();
  return (
    <View style={layout.wrap}>
      {rect && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: p.teal,
              backgroundColor: p.tint,
            },
            !reduced && {
              transitionProperty: ['left', 'top', 'width', 'height'],
              transitionDuration: motion.quick,
            },
          ]}
        />
      )}
      {options.map((v) => (
        <Tap
          key={v}
          onLayout={(box) => {
            setRects((previous) => new Map(previous).set(v, box));
          }}
          onPress={() => {
            if (v !== value) playCue('selection');
            onChange(v);
          }}
          selected={v === value}
          style={{
            minHeight: 44,
            justifyContent: 'center',
            borderRadius: 12,
            paddingHorizontal: 13,
            backgroundColor: v === value ? (rect ? 'transparent' : p.tint) : p.surface,
            borderColor: v === value ? (rect ? 'transparent' : p.teal) : p.border,
            borderWidth: 1,
          }}
        >
          <T variant="label" style={{ fontSize: 14 }} color={v === value ? p.teal : p.muted}>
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
        <View style={{ padding: 10, borderRadius: 13, backgroundColor: p.inset }}>
          <Icon name={icon} size={18} color={p.teal} />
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
