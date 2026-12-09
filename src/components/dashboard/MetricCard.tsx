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
    <Card style={{ flexGrow: 1, flexBasis: 130, minWidth: 130, padding: 16, gap: 9 }}>
      <View style={layout.between}>
        <View
          style={{ alignSelf: 'flex-start', padding: 8, borderRadius: 10, backgroundColor: bg }}
        >
          <Icon name={icon} size={18} color={p[tone]} />
        </View>
      </View>
      <T variant="small" muted>
        {label}
      </T>
      <T
        variant="value"
        style={(width < 380 || value.length > 10) && { fontSize: 21, lineHeight: 28 }}
      >
        {value}
      </T>
      <T variant="small" muted>
        {note}
      </T>
    </Card>
  );
}
