import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  I18nManager,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Animated, { ReduceMotion, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { dock, dockBottom, motion, shadows, sizes } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Icon, Mark, type IconName } from '@/components/ui/Icon';
import { Avatar, T, Tap, layout } from '@/components/ui/primitives';
import { useDarkMode, usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
const tabs: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  projects: { label: 'Projects', icon: 'project' },
  clients: { label: 'Clients', icon: 'client' },
  finances: { label: 'Finances', icon: 'finance' },
  more: { label: 'More', icon: 'more' },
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
    insets = useSafeAreaInsets(),
    p = usePalette();
  const { state: ws, profile } = useWorkspace();
  const items = state.routes.map((route, index) => {
    const item = tabs[route.name];
    if (!item) return null;
    const active = state.index === index;
    const color = desktop ? (active ? '#AEEDD4' : '#CFDDDE') : active ? p.glassInk : p.glassMuted;
    return (
      <Tap
        key={route.key}
        role="tab"
        label={item.label}
        selected={active}
        onPress={() => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (active || event.defaultPrevented) return;
          navigateToTab(route.key);
          if (!desktop && Platform.OS === 'ios') void Haptics.selectionAsync().catch(() => {});
        }}
        style={desktop ? [layout.row, styles.railItem, active && styles.railActive] : styles.tab}
      >
        <TabGlyph active={active} name={item.icon} color={color} />
        <T
          color={color}
          variant={desktop ? 'label' : 'small'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={!desktop && [styles.label, active && { fontFamily: 'DMBold' }]}
        >
          {item.label}
        </T>
        {desktop && active && <View style={styles.dot} />}
      </Tap>
    );
  });
  if (!desktop)
    return (
      <MobileDock index={state.index} count={state.routes.length}>
        {items}
      </MobileDock>
    );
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
          label="Open workspace settings"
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

function TabGlyph({ active, name, color }: { active: boolean; name: IconName; color: string }) {
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        scale: withSpring(active ? 1.09 : 1, {
          ...motion.spring,
          reduceMotion: ReduceMotion.System,
        }),
      },
    ],
  }));
  return (
    <Animated.View style={style}>
      <Icon name={name} size={sizes.tabIcon} color={color} />
    </Animated.View>
  );
}

function MobileDock({
  index,
  count,
  children,
}: {
  index: number;
  count: number;
  children: ReactNode;
}) {
  const p = usePalette();
  const dark = useDarkMode();
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [solid, setSolid] = useState(Platform.OS === 'ios');
  const [keyboard, setKeyboard] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let mounted = true;
    const change = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setSolid);
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((v) => {
        if (mounted) setSolid(v);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      change.remove();
    };
  }, []);
  const barWidth = Math.min(dock.maxWidth, width - 2 * dock.gutter - safe.left - safe.right);
  const slot = (barWidth - 2 * dock.inset) / count;
  const x = (I18nManager.isRTL ? -1 : 1) * slot * index;
  const slide = useAnimatedStyle(() => ({
    transform: [
      { translateX: withSpring(x, { ...motion.spring, reduceMotion: ReduceMotion.System }) },
    ],
  }));
  if (keyboard) return null;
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
            <Animated.View
              pointerEvents="none"
              style={[
                styles.indicator,
                { width: slot, backgroundColor: p.glassSelection, borderColor: p.glassEdge },
                slide,
              ]}
            />
            {children}
          </View>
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
    borderWidth: 1,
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
