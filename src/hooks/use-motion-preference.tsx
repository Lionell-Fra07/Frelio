import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { ReduceMotion, ReducedMotionConfig, useReducedMotion } from 'react-native-reanimated';

const MotionPreference = createContext(false);

// Reanimated's hook reads the launch setting. Keep gestures and CSS transitions
// in sync if the user changes accessibility settings while Frelio is open.
export function MotionProvider({ children }: { children: ReactNode }) {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      const change = () => setReduced(media.matches);
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    }
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);
  return (
    <MotionPreference.Provider value={reduced}>
      {reduced !== initial && (
        <ReducedMotionConfig mode={reduced ? ReduceMotion.Always : ReduceMotion.Never} />
      )}
      {children}
    </MotionPreference.Provider>
  );
}

export const useMotionPreference = () => useContext(MotionPreference);
