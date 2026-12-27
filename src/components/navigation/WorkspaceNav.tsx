import { useSolidSurface } from '@/hooks/use-solid-surface';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { BlurView } from '@/components/ui/SurfaceBlur';
import { GestureDetector } from 'react-native-gesture-handler';
import { feedback } from '@/components/ui/feedback';
import { useDockGesture } from './useDockGesture';
import Animated, { useAnimatedStyle, interpolateColor } from 'react-native-reanimated';
import { dock, dockBottom, shadows, sizes } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Icon, Mark, type IconName } from '@/components/ui/Icon';
import { Avatar, T, Tap, layout } from '@/components/ui/primitives';
import { useDarkMode, usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
const tabs: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  clients: { label: 'Clients', icon: 'client' },
  assistant: { label: 'AI', icon: 'sparkle' },
  projects: { label: 'Projects', icon: 'project' },
  finances: { label: 'Finances', icon: 'finance' },
};
export function Wordmark({ dark = false }: { dark?: boolean }) {
  const p = usePalette();
  return (
    <View style={[layout.row, { gap: 7 }]}>
      <View
        style={{
          backgroundColor: '#133640',
          width: 36,
          height: 36,
          borderRadius: 11,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Mark size={33} />
      </View>
      <T
        color={dark ? '#F3FAF7' : p.ink}
        variant="section"
        style={{ fontSize: 27, lineHeight: 34, letterSpacing: -1.4 }}
      >
        Frelio
      </T>
    </View>
  );
}
export function WorkspaceNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { width } = useWindowDimensions(),
    desktop = width >= dock.desktop,
    insets = useSafeAreaInsets();
  const { state: ws, profile } = useWorkspace();
  function select(index: number) {
    const route = state.routes[index];
    if (!route || !tabs[route.name]) return false;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (event.defaultPrevented) return false;
    if (index !== state.index) {
      navigateToTab(route.key);
      if (!desktop) feedback('selection');
    }
    return true;
  }
  if (!desktop) return <MobileDock state={state} select={select} />;
  const items = state.routes.map((route, index) => {
    const item = tabs[route.name];
    if (!item) return null;
    const active = state.index === index;
    const color = active ? '#AEEDD4' : item.icon === 'sparkle' ? '#94E4C9' : '#CFDDDE';
    return (
      <Tap
        key={route.key}
        role="tab"
        label={item.label}
        selected={active}
        onPress={() => select(index)}
        style={[layout.row, styles.railItem, active && styles.railActive]}
      >
        <Icon name={item.icon} size={sizes.tabIcon} filled={active && item.icon === 'sparkle'} color={color} />
        <T color={color} variant="label" numberOfLines={1}>
          {item.label}
        </T>
        {active && <View style={styles.dot} />}
      </Tap>
    );
  });
  return (
    <View style={[styles.rail, { paddingTop: 32 + insets.top, paddingBottom: 24 + insets.bottom }]}>
      <Wordmark dark />
      <T variant="micro" color="#ADBFCA" style={{ marginTop: 24, marginLeft: 10 }}>
        WORKSPACE
      </T>
      <View style={{ gap: 5, marginTop: -15 }}>{items}</View>
      <View style={{ marginTop: 'auto', gap: 16 }}>
        <View style={{ height: 1, backgroundColor: '#38505A' }} />
        <Tap
          label="Profile and settings"
          onPress={() => router.push('/more')}
          style={layout.row}
        >
          <Avatar name={profile.name || 'F'} size={36} />
          <View style={layout.flex}>
            <T variant="label" color="#F4FAF9">
              {profile.name || 'My workspace'}
            </T>
            <T variant="small" color="#ADBFCA">
              {ws.mode === 'demo' ? 'Demo workspace' : 'Personal workspace'}
            </T>
          </View>
          <Icon name="right" color="#ADBFCA" size={14} />
        </Tap>
      </View>
    </View>
  );
}

type Lens = ReturnType<typeof useDockGesture>;

function DockItem({
  lens,
  item,
  index,
  active,
  onPress,
}: {
  lens: Lens;
  item: (typeof tabs)[string];
  index: number;
  active: boolean;
  onPress: () => void;
}) {
  const p = usePalette();
  const { position, pressure, reduced, rtl } = lens;
  const glyph = useAnimatedStyle(() => {
    const distance = position.value - index;
    const weight = Math.max(0, 1 - Math.abs(distance));
    const focus = weight * weight * (3 - 2 * weight);
    return {
      opacity: 0.88 + 0.12 * focus,
      transform: [
        { translateX: reduced ? 0 : (rtl ? -1 : 1) * distance * focus * pressure.value * 8 },
        { translateY: reduced ? 0 : -1.6 * focus * pressure.value },
        { scale: reduced ? 1 : 1 + focus * (0.065 + 0.22 * pressure.value) },
      ],
    };
  });
  const accent = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(position.value - index)),
  }));
  const ai = item.icon === 'sparkle';
  const resting = ai ? p.teal : p.glassMuted;
  const color = active ? p.glassInk : resting;
  return (
    <Tap role="tab" label={item.label} selected={active} onPress={onPress} style={styles.tab}>
      <Animated.View style={glyph}>
        <Icon name={item.icon} size={sizes.tabIcon} color={resting} />
        <Animated.View style={[StyleSheet.absoluteFill, accent]}>
          <Icon name={item.icon} size={sizes.tabIcon} filled={ai} color={p.glassInk} />
        </Animated.View>
      </Animated.View>
      <T
        color={color}
        variant="small"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[styles.label, active && { fontFamily: 'DMBold' }]}
      >
        {item.label}
      </T>
    </Tap>
  );
}

function MobileDock({
  state,
  select,
}: {
  state: BottomTabBarProps['state'];
  select: (index: number) => boolean;
}) {
  const [keyboard, setKeyboard] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return keyboard ? null : <DockSurface state={state} select={select} />;
}

function DockSurface({
  state,
  select,
}: {
  state: BottomTabBarProps['state'];
  select: (index: number) => boolean;
}) {
  const count = state.routes.length;
  const lens = useDockGesture(state.index, count, select);
  const { width: measured, position, pressure, impulse, reduced, rtl } = lens;
  const p = usePalette();
  const dark = useDarkMode();
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const solid = useSolidSurface();
  const barWidth = Math.min(dock.maxWidth, width - 2 * dock.gutter - safe.left - safe.right);
  const slide = useAnimatedStyle(() => {
    const slot = (Math.max(measured.value, 2 * dock.inset) - 2 * dock.inset) / count;
    const lift = reduced ? 0 : pressure.value;
    const stretch = Math.abs(impulse.value);
    const scaleX = 1 + 0.17 * lift + 0.26 * stretch;
    const extra = (slot * (scaleX - 1)) / 2;
    const offset = Math.max(extra, Math.min((count - 1) * slot - extra, position.value * slot));
    return {
      width: slot,
      transform: [
        { translateX: (rtl ? -1 : 1) * offset },
        { scaleX },
        { scaleY: 1 + 0.095 * lift - 0.06 * stretch },
      ],
      backgroundColor: solid
        ? p.glassSelection
        : interpolateColor(
            pressure.value,
            [0, 1],
            [dark ? '#33766499' : '#ABEAD4A6', dark ? '#549C905C' : '#BFF6E582'],
          ),
      borderColor: interpolateColor(
        pressure.value,
        [0, 1],
        [p.glassEdge, dark ? '#C6FFEDAB' : '#FFFFFF'],
      ),
      shadowOpacity: 0.05 + 0.2 * lift,
    };
  });
  const highlight = useAnimatedStyle(() => ({
    opacity: solid ? 0 : 0.16 + pressure.value * 0.65,
    transform: [
      { translateX: (rtl ? -1 : 1) * (impulse.value * 9 + (position.value / count - 0.5) * 16) },
    ],
  }));
  const glass =
    !solid && Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.float,
        { bottom: dockBottom(safe.bottom), left: safe.left, right: safe.right },
      ]}
    >
      <View style={[styles.shadow, { width: barWidth }]}>
        <View style={[styles.shell, { backgroundColor: solid ? p.surface : 'transparent' }]}>
          {!solid && (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {glass ? (
                <GlassView
                  colorScheme={dark ? 'dark' : 'light'}
                  glassEffectStyle="regular"
                  style={[StyleSheet.absoluteFill, styles.round]}
                />
              ) : (
                Platform.OS !== 'android' && (
                  <BlurView
                    style={StyleSheet.absoluteFill}
                    tint={dark ? 'dark' : 'light'}
                    intensity={78}
                  />
                )
              )}
              <View
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: Platform.OS === 'android' ? p.glass : p.glassWash },
                ]}
              />
            </View>
          )}
          <View pointerEvents="none" style={[styles.rim, { borderColor: p.glassEdge }]} />
          <View style={styles.track}>
            <Animated.View pointerEvents="none" style={[styles.indicator, slide]}>
              <Animated.View style={[styles.glint, highlight]} />
              {!solid && <View style={styles.reflection} />}
            </Animated.View>
            {state.routes.map((route, i) => (
              <DockItem
                key={route.key}
                lens={lens}
                item={tabs[route.name]}
                index={i}
                active={i === state.index}
                onPress={() => select(i)}
              />
            ))}
          </View>
          {/* Browser taps go directly to the accessible buttons. Native keeps the drag surface. */}
          {Platform.OS === 'web' ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}
              onLayout={({ nativeEvent }) => measured.set(nativeEvent.layout.width)} />
          ) : (
          <View style={StyleSheet.absoluteFill} accessible={false} collapsable={false}>
            <GestureDetector gesture={lens.gesture} touchAction="none">
              <View
                accessible={false}
                collapsable={false}
                style={StyleSheet.absoluteFill}
                onLayout={({ nativeEvent }) => {
                  measured.set(nativeEvent.layout.width);
                }}
              />
            </GestureDetector>
          </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  float: { position: 'absolute', alignItems: 'center', zIndex: 5 },
  round: { borderRadius: dock.height / 2 },
  shadow: {
    ...shadows.bar,
    borderRadius: dock.height / 2,
    backgroundColor: 'rgba(12,35,42,0.025)',
  },
  shell: {
    height: dock.height,
    borderRadius: dock.height / 2,
    overflow: 'hidden',
    padding: dock.inset,
  },
  rim: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderTopWidth: 1.5,
    borderRadius: dock.height / 2,
  },
  track: { flex: 1, flexDirection: 'row' },
  indicator: {
    position: 'absolute',
    start: 0,
    top: 0,
    bottom: 0,
    borderRadius: 29,
    shadowColor: '#002D2A',
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    borderWidth: 1,
  },
  glint: {
    position: 'absolute',
    width: '46%',
    height: 5,
    top: 0,
    left: '27%',
    borderTopWidth: 1.6,
    borderRadius: 6,
    borderColor: '#FFFFFF',
  },
  reflection: {
    position: 'absolute',
    left: 3,
    right: 3,
    bottom: 1,
    height: '74%',
    borderRadius: 27,
    borderBottomWidth: 1.5,
    borderColor: '#8DECCD70',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: sizes.target },
  label: {
    fontFamily: 'DMMedium',
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: -0.15,
    maxWidth: '98%',
  },
  rail: { width: 215, backgroundColor: '#112C39', paddingHorizontal: 18, gap: 28 },
  railItem: { minHeight: 48, paddingHorizontal: 13, borderRadius: 12 },
  railActive: { backgroundColor: '#244651' },
  dot: { marginLeft: 'auto', height: 6, width: 6, borderRadius: 3, backgroundColor: '#9CE4C9' },
});
