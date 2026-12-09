import type { TextStyle } from 'react-native';

export const light = {
  bg: '#F5F7F8',
  surface: '#FFFFFF',
  inset: '#EEF2F3',
  ink: '#162B39',
  muted: '#576975',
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
};
export const type = {
  title: { fontFamily: 'DMBold', fontSize: 32, lineHeight: 39, letterSpacing: -1.3 },
  section: { fontFamily: 'DMBold', fontSize: 20, lineHeight: 26, letterSpacing: -0.65 },
  heading: { fontFamily: 'DMBold', fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: 'DMRegular', fontSize: 15, lineHeight: 22 },
  label: { fontFamily: 'DMMedium', fontSize: 14, lineHeight: 20 },
  small: { fontFamily: 'DMRegular', fontSize: 13, lineHeight: 19 },
  micro: { fontFamily: 'DMBold', fontSize: 11, lineHeight: 16, letterSpacing: 1.1 },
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
