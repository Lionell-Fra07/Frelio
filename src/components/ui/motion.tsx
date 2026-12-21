import { useMotionPreference } from '@/hooks/use-motion-preference';
import { useEffect, useRef, type ReactNode } from 'react';
import Animated, {
  FadeIn,
  FadeInDown,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '@/constants/theme';

export const appear = FadeIn.duration(motion.quick).reduceMotion(ReduceMotion.System);
export const rise = FadeInDown.duration(motion.normal).reduceMotion(ReduceMotion.System);
export const reflow = LinearTransition.duration(motion.normal).reduceMotion(ReduceMotion.System);

// Replace the formatted value atomically. Never count through fictitious amounts.
export function ChangedValue({ value, children }: { value: string; children: ReactNode }) {
  const previous = useRef(value);
  const reveal = useSharedValue(1);
  const reduced = useMotionPreference();
  useEffect(() => {
    if (!reduced && previous.current !== value) {
      reveal.value = 0;
      reveal.value = withTiming(1, { duration: motion.normal });
    }
    previous.current = value;
  }, [value, reveal, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.6 + 0.4 * reveal.value,
    transform: [{ translateY: 4 * (1 - reveal.value) }],
  }));
  return <Animated.View style={[{ maxWidth: '100%' }, style]}>{children}</Animated.View>;
}
