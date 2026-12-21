import { motion } from '@/constants/theme';
import { View } from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import Animated, { useAnimatedStyle, withTiming, ReduceMotion } from 'react-native-reanimated';
import type { Project } from '@/types/workspace';
import { usePalette } from '@/hooks/use-theme';
import { Badge, Card, T, layout } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { clientName, dateLabel, progress } from '@/services/ledger';
import { useWorkspace } from '@/services/workspace';
import { openProject } from '@/services/navigation';
export function ProjectArt({ seed, size = 44 }: { seed: string; size?: number }) {
  const v = Array.from(seed).reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: ['#DCE4F8', '#E8DFD4', '#D3EBE0'][v],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
        {v === 0 ? (
          <>
            {[0, 1, 2, 3, 4].map((i) => (
              <Path
                key={i}
                d={'M' + (-10 + i * 8) + ' 48 18 0h6L' + (-4 + i * 8) + ' 48Z'}
                fill="#6578AA"
              />
            ))}
          </>
        ) : v === 1 ? (
          <>
            {[5, 12, 19].map((x) => (
              <Rect
                key={x}
                x={x}
                y={x}
                width={28}
                height={28}
                rx={3}
                fill="none"
                stroke="#977654"
                strokeWidth={2}
              />
            ))}
          </>
        ) : (
          <>
            {[0, 1, 2, 3].map((i) => (
              <Circle
                key={i}
                cx={10 + i * 8}
                cy={24}
                r={15}
                stroke="#4F907D"
                fill="none"
                strokeWidth={2}
              />
            ))}
          </>
        )}
      </Svg>
    </View>
  );
}
export function ProgressBar({ value }: { value: number }) {
  const p = usePalette();
  const style = useAnimatedStyle(() => ({
    backgroundColor: withTiming(value === 100 ? p.teal : p.chart, { duration: motion.normal }),
    width: withTiming(`${value}%` as `${number}%`, {
      duration: motion.reveal,
      reduceMotion: ReduceMotion.System,
    }),
  }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      style={{ height: 8, borderRadius: 8, backgroundColor: p.inset, overflow: 'hidden' }}
    >
      <Animated.View style={[{ height: 8, borderRadius: 8 }, style]} />
    </View>
  );
}
export function ProjectCard({ project, compact = false }: { project: Project; compact?: boolean }) {
  const { records } = useWorkspace(),
    p = usePalette(),
    percent = progress(project);
  return (
    <Card
      onPress={() => openProject(project.id)}
      label={'Open ' + project.name}
      style={{ gap: 13 }}
    >
      <View style={layout.between}>
        <View style={layout.row}>
          <ProjectArt seed={project.id} />
        </View>
        <Badge value={project.status} />
      </View>
      <View>
        <T variant="heading">{project.name}</T>
        <T variant="small" muted>
          {clientName(records, project.clientId)}
        </T>
      </View>
      {!compact && !!project.description && (
        <T muted variant="small">
          {project.description}
        </T>
      )}
      <View style={{ gap: 6 }}>
        <View style={layout.between}>
          <T variant="small" muted>
            Progress
          </T>
          <T variant="small" style={{ fontFamily: 'DMBold', fontVariant: ['tabular-nums'] }}>
            {percent}%
          </T>
        </View>
        <ProgressBar value={percent} />
      </View>
      <View
        style={[layout.between, { paddingTop: 9, borderTopColor: p.border, borderTopWidth: 1 }]}
      >
        <View style={layout.row}>
          <Icon name="calendar" size={14} color={p.muted} />
          <T variant="small" muted>
            {project.due ? dateLabel(project.due) : 'No deadline'}
          </T>
        </View>
        {!compact && (
          <T variant="small" color={p.teal}>
            {project.priority} priority
          </T>
        )}
      </View>
    </Card>
  );
}
