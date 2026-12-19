import assert from 'node:assert/strict';
import test from 'node:test';
import React, { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import * as jsx from 'react/jsx-runtime';
import { compile } from './workspace-harness.mjs';

const theme = compile('constants/theme.ts');

test('mobile tabs preserve navigation events, haptics and accessibility fallbacks', async () => {
  const root = createRoot({
    nodeType: 11,
    addEventListener() {},
    ownerDocument: { addEventListener() {} },
  });
  const routes = ['index', 'projects', 'clients', 'finances', 'more'].map((name) => ({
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
  const { WorkspaceNav } = compile('components/navigation/WorkspaceNav.tsx', {
    react: React,
    'react/jsx-runtime': jsx,
    'react-native': {
      View,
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
    'expo-blur': {
      BlurView: () => {
        surface = 'blur';
        return null;
      },
    },
    'expo-haptics': {
      selectionAsync: async () => {
        haptics++;
      },
    },
    '@/constants/theme': theme,
    '@/components/ui/Icon': { Icon: () => null, Mark: () => null },
    '@/components/ui/primitives': {
      layout: {},
      T: () => null,
      Avatar: () => null,
      Tap: (props) => {
        if (props.role === 'tab') tabs.push(props);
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
    ['Home', 'Projects', 'Clients', 'Finances', 'More'],
  );
  for (const tab of tabs.slice(0, 3)) tab.onPress();
  assert.deepEqual(
    events,
    routes
      .slice(0, 3)
      .map(({ key }) => ({ type: 'tabPress', target: key, canPreventDefault: true })),
  );
  assert.deepEqual(actions, ['clients-key']);
  assert.equal(haptics, 1);
  native = false;
  await render(2);
  assert.equal(surface, 'blur');
  assert.equal(tabs.find((t) => t.selected).label, 'Clients');
  await act(async () => listeners.reduceTransparencyChanged(true));
  await render(2);
  assert.equal(surface, 'solid');
  await act(async () => listeners.keyboardDidShow());
  await render(2);
  assert.equal(tabs.length, 0);
  await act(async () => listeners.keyboardDidHide());
  assert.equal(tabs.length, 5);
  width = theme.dock.desktop;
  await render(2);
  assert.equal(tabs.length, 5);
  assert.deepEqual(listeners, {});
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
