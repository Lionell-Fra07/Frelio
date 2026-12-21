import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export function useSolidSurface() {
  const [solid, setSolid] = useState(Platform.OS === 'ios');
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      (value) => {
        pending = false;
        setSolid(value);
      },
    );
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((value) => {
        if (pending) setSolid(value);
      })
      .catch(() => {});
    return () => {
      pending = false;
      subscription.remove();
    };
  }, []);
  return solid;
}
