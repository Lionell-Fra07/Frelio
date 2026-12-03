import '@/global.css';

export const Palette = {
  navy: '#14263D',
  navySoft: '#203954',
  blue: '#6D8FAF',
  teal: '#63B8A8',
  tealLight: '#E7F5F1',
  background: '#F5F7FA',
  surface: '#FFFFFF',
  text: '#17283D',
  muted: '#738197',
  border: '#E8EDF2',
  warning: '#C8894E',
  warningLight: '#FBF1E7',
  red: '#C96565',
} as const;

export const ThemeColors = {
  navy: '#14263D', navySoft: '#203954', blue: '#6D8FAF', teal: '#63B8A8', tealLight: '#E7F5F1',
  background: '#F5F7FA', surface: '#FFFFFF', text: '#17283D', muted: '#738197', border: '#E8EDF2',
  warning: '#C8894E', warningLight: '#FBF1E7', red: '#C96565',
} as const;

export const Colors = {
  light: { text: Palette.text, background: Palette.background, backgroundElement: '#EEF2F6', backgroundSelected: '#DDE6EE', textSecondary: Palette.muted },
  dark: { text: '#F3F6FA', background: '#101A27', backgroundElement: '#1D2B3C', backgroundSelected: '#30445A', textSecondary: '#A9B6C5' },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export const Fonts = { mono: 'monospace' } as const;

export const Spacing = { half: 2, one: 4, two: 8, three: 12, four: 16, five: 20, six: 24, seven: 32 } as const;
export const BottomTabInset = 64;
export const MaxContentWidth = 720;
