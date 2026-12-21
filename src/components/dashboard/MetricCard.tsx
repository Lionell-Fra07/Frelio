import { ChangedValue } from '@/components/ui/motion';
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
  onPress,
}: {
  label: string;
  value: string;
  note: string;
  icon: IconName;
  tone?: 'teal' | 'amber' | 'blue' | 'rose';
  onPress?: () => void;
}) {
  const { width } = useWindowDimensions();
  const p = usePalette(),
    bg = tone === 'teal' ? p.tint : tone === 'amber' ? p.sand : tone === 'rose' ? p.rose : p.mist;
  return (
    <Card
      onPress={onPress}
      label={`${label}, ${value}, ${note}`}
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
            padding: 8,
            marginBottom: 3,
            borderRadius: 13,
            backgroundColor: bg,
          }}
        >
          <Icon name={icon} size={18} color={tone === 'rose' ? p.danger : p[tone]} />
        </View>
        {onPress && <Icon name="right" size={14} color={p.muted} />}
      </View>
      <T variant="small" muted>
        {label}
      </T>
      <ChangedValue value={value}>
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
      </ChangedValue>
      <T variant="small" muted style={{ fontSize: 12, lineHeight: 17 }}>
        {note}
      </T>
    </Card>
  );
}
