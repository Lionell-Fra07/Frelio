import { useColorScheme } from 'react-native';
import { dark, light, Colors } from '@/constants/theme';
import { useWorkspace } from '@/services/workspace';
export function useDarkMode() {
  const { state } = useWorkspace();
  const system = useColorScheme();
  return (
    state.preferences.appearance === 'Dark' ||
    (state.preferences.appearance === 'System' && system === 'dark')
  );
}
export function usePalette() {
  return useDarkMode() ? dark : light;
}
export function useTheme() {
  return useDarkMode() ? Colors.dark : Colors.light;
}
