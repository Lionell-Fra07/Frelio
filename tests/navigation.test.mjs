import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import * as jsx from 'react/jsx-runtime';
import { compile } from './workspace-harness.mjs';

const theme = compile('constants/theme.ts');

function dockModules(cue) {
  return {
    react: React,
    'react-native': { I18nManager: { isRTL: false } },
    '@/hooks/use-motion-preference': { useMotionPreference: () => false },
    'react-native-worklets': { scheduleOnRN: (fn, ...args) => fn(...args) },
    'react-native-gesture-handler': {
      useManualGesture: (config) => config,
      GestureStateManager: { activate() {}, deactivate() {}, fail() {} },
    },
    'react-native-reanimated': {
      useSharedValue: (value) =>
        React.useRef({
          value,
          set(next) {
            this.value = next;
          },
        }).current,
      withTiming: (x) => x,
      withSpring: (x) => x,
      useReducedMotion: () => false,
    },
    '@/constants/theme': theme,
    '@/components/ui/feedback': { feedback: cue },
  };
}

test('dock tracks fractional slots, reverses, and commits only on a valid final release', async () => {
  const ticks = [],
    commits = [];
  const modules = dockModules((cue) => ticks.push(cue));
  const { useDockGesture, dockPosition } = compile(
    'components/navigation/useDockGesture.ts',
    modules,
  );
  const root = createRoot({
    nodeType: 11,
    addEventListener() {},
    ownerDocument: { addEventListener() {} },
  });
  let dock;
  function Probe() {
    dock = useDockGesture(1, 5, (i) => {
      commits.push(i);
      return i !== 3;
    });
    return null;
  }
  await act(async () => root.render(createElement(Probe)));
  dock.width.value = 360;
  const g = dock.gesture;
  const point = (x, y = 34) => ({ numberOfTouches: 1, changedTouches: [{ x, y }] });
  const finish = (x, y, canceled = false) => {
    g.onTouchesUp(point(x, y));
    g.onFinalize({ canceled });
  };
  g.onTouchesDown(point(110));
  assert.equal(dock.pressure.value, 1);
  for (const x of [110, 145, 250, 320, 500, 180, 75, -10]) {
    g.onTouchesMove(point(x));
    assert.equal(dock.position.value, Math.max(0, Math.min(4, (x - 40) / 70)));
  }
  assert.deepEqual(commits, []);
  assert.ok(ticks.length > 0 && ticks.length < 8);
  finish(200);
  g.onFinalize({ canceled: false });
  assert.deepEqual(commits, [2]);
  assert.equal(dock.pressure.value, 0);
  for (const [x, y, canceled] of [
    [250, 10, true],
    [90, -2],
    [180, 90],
    [361, 33],
  ]) {
    g.onTouchesDown(point(110));
    g.onTouchesMove(point(247));
    finish(x, y, canceled);
    assert.equal(dock.position.value, 1);
  }
  g.onTouchesDown(point(50));
  g.onTouchesDown({ ...point(320), numberOfTouches: 2 });
  g.onFinalize({ canceled: true });
  assert.equal(dock.position.value, 1);
  g.onTouchesDown(point(280));
  g.onTouchesCancel({});
  g.onFinalize({ canceled: true });
  assert.equal(dock.position.value, 1);
  g.onTouchesDown(point(250));
  finish(250);
  assert.equal(dock.position.value, 1, 'prevented tab restores active position');
  g.onTouchesDown(point(335));
  finish(335);
  assert.deepEqual(commits, [2, 3, 4]);
  assert.equal(dockPosition(40, 360, 5, true), 4);
  assert.equal(dockPosition(250, 500, 5, true), 2);
  await act(async () => root.unmount());
});

test('mobile tabs preserve navigation events, haptics and accessibility fallbacks', async () => {
  const root = createRoot({
    nodeType: 11,
    addEventListener() {},
    ownerDocument: { addEventListener() {} },
  });
  const Tabs = Object.assign(() => null, { Screen: () => null });
  const layout = compile('app/(tabs)/_layout.tsx', {
    'react/jsx-runtime': jsx, 'expo-router': { Tabs },
    'react-native': { useWindowDimensions: () => ({ width: 320 }) },
    '@/hooks/use-motion-preference': { useMotionPreference: () => false },
    '@/hooks/use-theme': { usePalette: () => theme.light },
    '@/constants/theme': theme,
  }).default();
  assert.equal(layout.props.backBehavior, 'history');
  const names = layout.props.children.map(screen => screen.props.name);
  assert.deepEqual(names, ['index', 'clients', 'assistant', 'projects', 'finances']);
  const routes = names.map((name) => ({
    name,
    key: name + '-key',
  }));
  const actions = [],
    events = [],
    listeners = {};
  let tabs,
    surface,
    haptics = 0,
    native = true,
    width = 320;
  const View = ({ children }) => children;
  const addListener = (name, fn) => {
    listeners[name] = fn;
    return {
      remove() {
        delete listeners[name];
      },
    };
  };
  const { feedback } = compile('components/ui/feedback.ts', {
    'react-native': { Platform: { OS: 'ios' } },
    'expo-haptics': {
      selectionAsync: async () => {
        haptics++;
      },
    },
  });
  const modules = dockModules(feedback);
  let touch;
  const { WorkspaceNav } = compile('components/navigation/WorkspaceNav.tsx', {
    '@/hooks/use-solid-surface': compile('hooks/use-solid-surface.ts', {
      react: React,
      'react-native': {
        Platform: { OS: 'ios' },
        AccessibilityInfo: {
          addEventListener: addListener,
          isReduceTransparencyEnabled: async () => false,
        },
      },
    }),
    './useDockGesture': compile('components/navigation/useDockGesture.ts', modules),
    '@/components/ui/feedback': modules['@/components/ui/feedback'],
    'react-native-gesture-handler': {
      GestureDetector: ({ gesture, children }) => {
        touch = gesture;
        return children;
      },
    },
    react: React,
    'react/jsx-runtime': jsx,
    'react-native': {
      View: (props) => {
        props.onLayout?.({ nativeEvent: { layout: { width: width - theme.dock.gutter * 2 } } });
        return props.children;
      },
      Platform: { OS: 'ios' },
      StyleSheet: { create: (s) => s },
      I18nManager: {},
      Keyboard: { addListener },
      useWindowDimensions: () => ({ width }),
      AccessibilityInfo: {
        addEventListener: addListener,
        isReduceTransparencyEnabled: async () => false,
      },
    },
    'react-native-safe-area-context': {
      useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: 34 }),
    },
    'react-native-reanimated': {
      __esModule: true,
      default: { View },
      ReduceMotion: {},
      interpolateColor: (_, __, colors) => colors[0],
      useAnimatedStyle: (fn) => fn(),
      withSpring: (x) => x,
    },
    'expo-glass-effect': {
      GlassView: () => {
        surface = 'glass';
        return null;
      },
      isGlassEffectAPIAvailable: () => native,
      isLiquidGlassAvailable: () => true,
    },
    '@/components/ui/SurfaceBlur': {
      BlurView: () => {
        surface = 'blur';
        return null;
      },
    },
    '@/constants/theme': theme,
    '@/components/ui/Icon': { Icon: () => null, Mark: () => null },
    '@/components/ui/primitives': {
      layout: {},
      T: () => null,
      Avatar: () => null,
      Tap: (props) => {
        React.useLayoutEffect(() => {
          if (props.role !== 'tab') return;
          tabs.push(props);
          return () => {
            tabs = tabs.filter((tab) => tab !== props);
          };
        });
        return props.children;
      },
    },
    '@/hooks/use-theme': { useDarkMode: () => false, usePalette: () => theme.light },
    '@/services/workspace': { useWorkspace: () => ({ state: {}, profile: {} }) },
  });
  const render = async (index) => {
    tabs = [];
    surface = 'solid';
    await act(async () =>
      root.render(
        createElement(WorkspaceNav, {
          state: { routes, index },
          navigateToTab: (key) => actions.push(key),
          emitter: {
            emit(event) {
              events.push(event);
              return { defaultPrevented: event.target === routes[1].key };
            },
          },
        }),
      ),
    );
  };
  await render(0);
  assert.equal(surface, 'glass');
  assert.deepEqual(
    tabs.map((t) => t.label),
    ['Home', 'Clients', 'AI', 'Projects', 'Finances'],
  );
  for (const tab of tabs.slice(0, 3)) tab.onPress();
  assert.deepEqual(
    events,
    routes
      .slice(0, 3)
      .map(({ key }) => ({ type: 'tabPress', target: key, canPreventDefault: true })),
  );
  assert.deepEqual(actions, ['assistant-key']);
  assert.equal(haptics, 1);
  const at = (x) => ({ numberOfTouches: 1, changedTouches: [{ x, y: 30 }] });
  touch.onTouchesDown(at(45));
  touch.onTouchesMove(at(165));
  assert.equal(events.length, 3);
  touch.onTouchesUp(at(210));
  touch.onFinalize({ canceled: false });
  assert.equal(events.length, 4);
  assert.deepEqual(actions, ['assistant-key', 'projects-key']);
  touch.onTouchesDown(at(274));
  touch.onTouchesCancel({});
  touch.onFinalize({ canceled: true });
  assert.equal(events.length, 4);
  native = false;
  await render(2);
  assert.equal(surface, 'blur');
  assert.equal(tabs.find((t) => t.selected).label, 'AI');
  await act(async () => listeners.reduceTransparencyChanged(true));
  await render(2);
  assert.equal(surface, 'solid');
  await act(async () => listeners.keyboardDidShow());
  await render(2);
  assert.equal(tabs.length, 0);
  await act(async () => listeners.keyboardDidHide());
  assert.equal(tabs.length, 5);
  for (const [i, label] of ['Home', 'Clients', 'AI', 'Projects', 'Finances'].entries()) {
    await render(i);
    assert.equal(tabs.find(tab => tab.selected)?.label, label);
  }
  width = theme.dock.desktop;
  await render(2);
  assert.equal(tabs.length, 5);
  assert.deepEqual(listeners, {});
  await act(async () => root.unmount());
});

test('reduced motion keeps direct tracking and release without a spring', async () => {
  const modules = dockModules(() => {});
  modules['@/hooks/use-motion-preference'].useMotionPreference = () => true;
  modules['react-native-reanimated'].withSpring = () => assert.fail('unexpected spring');
  modules['react-native-reanimated'].withTiming = () => assert.fail('unexpected timing');
  const { useDockGesture } = compile('components/navigation/useDockGesture.ts', modules);
  const root = createRoot({
    nodeType: 11,
    addEventListener() {},
    ownerDocument: { addEventListener() {} },
  });
  let dock;
  const commits = [];
  function Probe() {
    dock = useDockGesture(0, 5, (i) => {
      commits.push(i);
      return true;
    });
    return null;
  }
  await act(async () => root.render(createElement(Probe)));
  dock.width.set(360);
  const point = (x) => ({ numberOfTouches: 1, changedTouches: [{ x, y: 32 }] });
  dock.gesture.onTouchesDown(point(40));
  dock.gesture.onTouchesMove(point(145));
  assert.equal(dock.position.value, 1.5);
  dock.gesture.onTouchesUp(point(180));
  dock.gesture.onFinalize({ canceled: false });
  assert.deepEqual(commits, [2]);
  await act(async () => root.unmount());
});

test('compact and large phone layouts clear the dock and keep accessible tab targets', () => {
  const { dock, dockBottom, contentBottom } = theme;
  for (const [width, safe] of [
    [320, 0],
    [375, 21],
    [430, 34],
    [744, 20],
  ]) {
    assert.ok(contentBottom(width, safe, false) >= dockBottom(safe) + dock.height + 16);
    assert.ok((Math.min(dock.maxWidth, width - 2 * dock.gutter) - 2 * dock.inset) / 5 >= 44);
    assert.ok(dock.height - 2 * dock.inset >= 44);
  }
});

test('light and dark body, button, selected tab and badge text retain 4.5:1 contrast', () => {
  function luminance(hex) {
    const [r, g, b] = hex
      .slice(1)
      .match(/../g)
      .map((channel) => parseInt(channel, 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  for (const p of [theme.light, theme.dark]) {
    for (const [fg, bg] of [
      ['ink', 'bg'],
      ['muted', 'surface'],
      ['onPrimary', 'primary'],
      ['glassInk', 'glassSelection'],
      ['glassMuted', 'surface'],
      ['teal', 'tint'],
      ['danger', 'rose'],
      ['amber', 'sand'],
      ['blue', 'mist'],
    ]) {
      const a = luminance(p[fg]),
        b = luminance(p[bg]);
      assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, fg + ' on ' + bg);
    }
  }
});
