import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type Cue = 'selection' | 'light' | 'confirm' | 'success' | 'warning';
let lastTick = 0;

export function feedback(cue: Cue) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  const now = Date.now();
  if (cue === 'selection' && now - lastTick < 85) return;
  lastTick = now;
  const response =
    cue === 'selection'
      ? Haptics.selectionAsync()
      : cue === 'success' || cue === 'warning'
        ? Haptics.notificationAsync(
            cue === 'success'
              ? Haptics.NotificationFeedbackType.Success
              : Haptics.NotificationFeedbackType.Warning,
          )
        : Haptics.impactAsync(
            cue === 'confirm'
              ? Haptics.ImpactFeedbackStyle.Medium
              : Haptics.ImpactFeedbackStyle.Light,
          );
  void response.catch(() => {});
}
