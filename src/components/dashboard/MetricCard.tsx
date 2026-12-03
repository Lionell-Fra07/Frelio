import { StyleSheet, Text, View } from 'react-native';
import { AppIcon, Card } from '@/components/ui/primitives';
import { ThemeColors } from '@/constants/theme';

const tones = { teal: ThemeColors.teal, amber: ThemeColors.warning, blue: ThemeColors.blue };
const backgrounds = { teal: ThemeColors.tealLight, amber: ThemeColors.warningLight, blue: '#EDF3F8' };

export function MetricCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: 'chart.bar' | 'doc.text' | 'briefcase' | 'person.2'; tone: keyof typeof tones }) {
  return <Card style={styles.card}><View style={[styles.icon, { backgroundColor: backgrounds[tone] }]}><AppIcon name={icon} size={17} color={tones[tone]} /></View><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text><Text style={styles.note}>{note}</Text></Card>;
}

const styles = StyleSheet.create({ card: { padding: 14, minHeight: 146, flex: 1 }, icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }, label: { color: ThemeColors.muted, fontSize: 12, fontWeight: '500' }, value: { color: ThemeColors.text, fontSize: 23, fontWeight: '700', marginTop: 4 }, note: { color: ThemeColors.muted, fontSize: 10, marginTop: 5 } });
