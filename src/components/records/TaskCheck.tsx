import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/primitives';
import type { Task } from '@/types/workspace';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
export function TaskCheck({ task, projectId }: { task: Task; projectId: string }) {
  const { change } = useWorkspace(),
    p = usePalette();
  const toggle = () =>
    change(
      (r) => ({
        ...r,
        projects: r.projects.map((v) =>
          v.id !== projectId
            ? v
            : {
                ...v,
                status: task.done && v.status === 'Completed' ? 'Active' : v.status,
                tasks: v.tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
              },
        ),
      }),
      'task',
      task.done ? 'Task reopened' : 'Task completed',
    );
  return (
    <Tap
      role="checkbox"
      checked={task.done}
      label={task.name}
      onPress={toggle}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: 23,
          height: 23,
          borderRadius: 7,
          borderWidth: 1.5,
          borderColor: task.done ? p.teal : p.muted,
          backgroundColor: task.done ? p.teal : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {task.done && (
          <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}>
            <Icon name="check" size={15} color={p.bg} />
          </Animated.View>
        )}
      </View>
    </Tap>
  );
}
