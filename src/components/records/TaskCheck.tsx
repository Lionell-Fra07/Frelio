import { View } from 'react-native';
import Animated, { ZoomIn, ReduceMotion } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { Tap } from '@/components/ui/primitives';
import type { Task } from '@/types/workspace';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
export function TaskCheck({ task, projectId }: { task: Task; projectId: string }) {
  const { records, mutateProject, notify } = useWorkspace(),
    p = usePalette();
  const toggle = async () => {
    const project = records.projects.find(v => v.id === projectId);
    if (!project) return;
    const error = await mutateProject({
      ...project,
      status: task.done && project.status === 'Completed' ? 'Active' : project.status,
      tasks: project.tasks.map(t => t.id === task.id ? { ...t, done: !t.done } : t),
    }, 'task');
    if (error) notify(error);
  };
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
          width: 25,
          height: 25,
          borderRadius: 9,
          borderWidth: 1.5,
          borderColor: task.done ? p.teal : p.muted,
          backgroundColor: task.done ? p.teal : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {task.done && (
          <Animated.View entering={ZoomIn.duration(180).reduceMotion(ReduceMotion.System)}>
            <Icon name="check" size={17} color={p.bg} />
          </Animated.View>
        )}
      </View>
    </Tap>
  );
}
