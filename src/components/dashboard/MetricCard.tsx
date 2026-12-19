import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { View, useWindowDimensions } from 'react-native';
import { usePalette } from '@/hooks/use-theme';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Card, T, layout } from '@/components/ui/primitives';
export function MetricCard({
  label,
  value,
  note,
  icon,
  tone = 'teal',
}: {
  label: string;
  value: string;
  note: string;
  icon: IconName;
  tone?: 'teal' | 'amber' | 'blue';
}) {
  const { width } = useWindowDimensions();
  const p = usePalette(),
    bg = tone === 'teal' ? p.tint : tone === 'amber' ? p.sand : p.mist;
  return (
    <Card
      style={{
        flexGrow: 1,
        flexBasis: width < 640 ? '45%' : '22%',
        minWidth: 126,
        padding: width < 380 ? 12 : 16,
        gap: 6,
      }}
    >
      <View style={layout.between}>
        <View
          style={{
            alignSelf: 'flex-start',
            padding: 9,
            marginBottom: 3,
            borderRadius: 13,
            backgroundColor: bg,
          }}
        >
          <Icon name={icon} size={18} color={p[tone]} />
        </View>
      </View>
      <T variant="small" muted>
        {label}
      </T>
      <Animated.View key={value} entering={FadeIn.duration(170).reduceMotion(ReduceMotion.System)}>
        <T
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          accessibilityLabel={label + ', ' + value}
          variant="value"
          style={(width < 380 || value.length > 10) && { fontSize: 21, lineHeight: 28 }}
        >
          {value}
        </T>
      </Animated.View>
      <T variant="small" muted style={{ fontSize: 12, lineHeight: 17 }}>
        {note}
      </T>
    </Card>
  );
}
