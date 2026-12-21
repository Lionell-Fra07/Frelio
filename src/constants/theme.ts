import type { TextStyle } from 'react-native';

export const light = {
  bg: '#F3F7F6',
  surface: '#FFFFFF',
  inset: '#EEF2F3',
  ink: '#162B39',
  muted: '#50636F',
  border: '#DBE3E5',
  teal: '#116F62',
  tint: '#E0F3EB',
  amber: '#875019',
  sand: '#FBEDD8',
  danger: '#A24044',
  rose: '#F9E5E5',
  blue: '#375C88',
  mist: '#E6EDF7',
  brand: '#112F3D',
  mint: '#94E4C9',
  chart: '#36A68E',
  coral: '#BE7369',
  primary: '#185F54',
  onPrimary: '#FFFFFF',
  glass: 'rgba(250,255,253,0.84)',
  glassWash: 'rgba(250,255,253,0.51)',
  glassEdge: 'rgba(255,255,255,0.94)',
  glassSelection: '#CEF1E3',
  glassInk: '#134F45',
  glassMuted: '#364F58',
  scrim: 'rgba(6,23,31,0.46)',
};
export const dark: typeof light = {
  bg: '#101E27',
  surface: '#1A2C37',
  inset: '#213642',
  ink: '#EEF5F5',
  muted: '#B0C1C9',
  border: '#324853',
  teal: '#8FDEC4',
  tint: '#203F3A',
  amber: '#F3C98A',
  sand: '#42392F',
  danger: '#F7AEB3',
  rose: '#483238',
  blue: '#AACCF2',
  mist: '#283A50',
  brand: '#112F3D',
  mint: '#94E4C9',
  chart: '#6ECBB2',
  coral: '#D09285',
  primary: '#96E5C8',
  onPrimary: '#10382F',
  glass: 'rgba(21,40,51,0.90)',
  glassWash: 'rgba(15,34,44,0.54)',
  glassEdge: 'rgba(213,248,244,0.20)',
  glassSelection: '#28554F',
  glassInk: '#BAF9DE',
  glassMuted: '#D6E3E5',
  scrim: 'rgba(2,10,16,0.70)',
};
export const type = {
  title: { fontFamily: 'DMBold', fontSize: 31, lineHeight: 38, letterSpacing: -1 },
  section: { fontFamily: 'DMBold', fontSize: 20, lineHeight: 26, letterSpacing: -0.65 },
  heading: { fontFamily: 'DMBold', fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: 'DMRegular', fontSize: 15, lineHeight: 22 },
  label: { fontFamily: 'DMMedium', fontSize: 15, lineHeight: 21 },
  small: { fontFamily: 'DMRegular', fontSize: 14, lineHeight: 20 },
  micro: { fontFamily: 'DMBold', fontSize: 11, lineHeight: 16, letterSpacing: 0.9 },
  value: {
    fontFamily: 'DMBold',
    fontSize: 28,
    lineHeight: 35,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 20,
  six: 24,
  seven: 32,
} as const;
export const Fonts = { mono: 'monospace' } as const;
function legacy(p: typeof light) {
  return {
    text: p.ink,
    background: p.bg,
    backgroundElement: p.inset,
    backgroundSelected: p.tint,
    textSecondary: p.muted,
  };
}
export const Colors = { light: legacy(light), dark: legacy(dark) };
export type ThemeColor = keyof typeof Colors.light;

export const radii = { field: 14, card: 21, sheet: 28, pill: 999 } as const;
export const sizes = { control: 50, target: 44, icon: 20, tabIcon: 22 } as const;
export const motion = {
  press: 80,
  quick: 165,
  normal: 230,
  reveal: 340,
  dockSpring: { damping: 23, stiffness: 390, mass: 0.65 },
  spring: { damping: 24, stiffness: 320, mass: 0.62 },
} as const;
export const shadows = {
  card: {
    shadowColor: '#0B2933',
    shadowOpacity: 0.055,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 9,
    elevation: 1,
  },
  bar: {
    shadowColor: '#061923',
    shadowOpacity: 0.19,
    shadowOffset: { width: 0, height: 7 },
    shadowRadius: 16,
    elevation: 9,
  },
} as const;

export const dock = { desktop: 1000, height: 68, gutter: 14, inset: 5, maxWidth: 530 } as const;
export const dockBottom = (safe: number) => Math.max(12, safe + 5);
export const contentBottom = (width: number, safe: number, detail: boolean) =>
  detail ? 32 : width >= dock.desktop ? 32 + safe : dockBottom(safe) + dock.height + 24;
