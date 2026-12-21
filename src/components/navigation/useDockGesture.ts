import { useMotionPreference } from '@/hooks/use-motion-preference';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { I18nManager } from 'react-native';
import { GestureStateManager, useManualGesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { dock, motion } from '@/constants/theme';
import { feedback } from '@/components/ui/feedback';

// Position is continuous, in slot units, with zero at the first icon's centre.
export function dockPosition(x: number, width: number, count: number, rtl: boolean) {
  'worklet';
  const slot = (width - 2 * dock.inset) / count;
  const position = ((rtl ? width - x : x) - dock.inset) / slot - 0.5;
  return Math.max(0, Math.min(count - 1, position));
}

export function useDockGesture(index: number, count: number, select: (i: number) => boolean) {
  const reduced = useMotionPreference();
  const rtl = I18nManager.isRTL;
  const width = useSharedValue(0);
  const position = useSharedValue(index);
  const pressure = useSharedValue(0);
  const impulse = useSharedValue(0);
  const tracking = useSharedValue(false);
  const candidate = useSharedValue(-1);
  const previous = useSharedValue(index);
  const tickTime = useSharedValue(0);
  const current = useRef({ index, select });

  useLayoutEffect(() => {
    current.current = { index, select };
  }, [index, select]);

  useEffect(() => {
    if (!tracking.value) position.set(reduced ? index : withSpring(index, motion.dockSpring));
  }, [index, reduced, position, tracking]);

  function commit(next: number) {
    const latest = current.current;
    if (!latest.select(next) && !tracking.value) {
      position.set(reduced ? latest.index : withSpring(latest.index, motion.dockSpring));
    }
  }

  // One recognizer owns taps, long holds and slides, including a tap with no move events.
  const gesture = useManualGesture({
    shouldCancelWhenOutside: false,
    onTouchesDown: (event) => {
      'worklet';
      const touch = event.changedTouches[0];
      if (
        tracking.value ||
        event.numberOfTouches !== 1 ||
        !touch ||
        width.value <= 2 * dock.inset
      ) {
        candidate.set(-1);
        GestureStateManager.fail(event.handlerTag);
        return;
      }
      tracking.set(true);
      candidate.set(-1);
      position.set(dockPosition(touch.x, width.value, count, rtl));
      previous.set(Math.round(position.value));
      pressure.set(reduced ? 1 : withTiming(1, { duration: motion.press }));
      impulse.set(0);
      GestureStateManager.activate(event.handlerTag);
    },
    onTouchesMove: (event) => {
      'worklet';
      const touch = event.changedTouches[0];
      if (!tracking.value || !touch) return;
      const next = dockPosition(touch.x, width.value, count, rtl);
      const delta = next - position.value;
      position.set(next);
      if (!reduced && delta !== 0) {
        impulse.set(Math.max(-1, Math.min(1, impulse.value * 0.55 + delta * 3)));
        impulse.set(withTiming(0, { duration: motion.quick }));
      }
      const nearest = Math.round(next);
      if (nearest !== previous.value && Math.abs(next - nearest) < 0.4) {
        previous.set(nearest);
        const now = Date.now();
        if (now - tickTime.value >= 100) {
          tickTime.set(now);
          scheduleOnRN(feedback, 'selection');
        }
      }
    },
    onTouchesUp: (event) => {
      'worklet';
      const touch = event.changedTouches[0];
      if (
        tracking.value &&
        touch &&
        touch.x >= 0 &&
        touch.x <= width.value &&
        touch.y >= 0 &&
        touch.y <= dock.height
      ) {
        candidate.set(Math.round(dockPosition(touch.x, width.value, count, rtl)));
      }
      GestureStateManager.deactivate(event.handlerTag);
    },
    onTouchesCancel: (event) => {
      'worklet';
      candidate.set(-1);
      GestureStateManager.fail(event.handlerTag);
    },
    onFinalize: (event) => {
      'worklet';
      if (!tracking.value) return;
      tracking.set(false);
      const next = event.canceled ? -1 : candidate.value;
      candidate.set(-1);
      const target = next < 0 ? index : next;
      position.set(reduced ? target : withSpring(target, motion.dockSpring));
      pressure.set(reduced ? 0 : withSpring(0, motion.spring));
      impulse.set(reduced ? 0 : withTiming(0, { duration: motion.quick }));
      if (next >= 0) scheduleOnRN(commit, next);
    },
  });
  return { gesture, position, impulse, pressure, width, reduced, rtl };
}
