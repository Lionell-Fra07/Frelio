import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

import { ThemeColors, MaxContentWidth, Spacing } from '@/constants/theme';

type IconName = 'plus' | 'arrow.up.right' | 'arrow.right' | 'clock' | 'checkmark' | 'briefcase' | 'person.2' | 'doc.text' | 'calendar' | 'ellipsis' | 'bell' | 'sparkles' | 'chevron.right' | 'square.grid.2x2' | 'chart.bar' | 'folder' | 'creditcard' | 'gearshape' | 'magnifyingglass';
const iconNames: Record<IconName, { ios: SFSymbol; android: any; web: any }> = {
  plus: { ios: 'plus', android: 'add', web: 'add' }, 'arrow.up.right': { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' }, 'arrow.right': { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }, clock: { ios: 'clock', android: 'schedule', web: 'schedule' }, checkmark: { ios: 'checkmark', android: 'check', web: 'check' }, briefcase: { ios: 'briefcase', android: 'work', web: 'work' }, 'person.2': { ios: 'person.2', android: 'group', web: 'group' }, 'doc.text': { ios: 'doc.text', android: 'description', web: 'description' }, calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, ellipsis: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }, bell: { ios: 'bell', android: 'notifications', web: 'notifications' }, sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }, 'chevron.right': { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }, 'square.grid.2x2': { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }, 'chart.bar': { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }, folder: { ios: 'folder', android: 'folder', web: 'folder' }, creditcard: { ios: 'creditcard', android: 'credit_card', web: 'credit_card' }, gearshape: { ios: 'gearshape', android: 'settings', web: 'settings' }, magnifyingglass: { ios: 'magnifyingglass', android: 'search', web: 'search' },
};

export function AppIcon({ name, size = 18, color = ThemeColors.navy }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView name={iconNames[name]} size={size} tintColor={color} fallback={<Text style={{ color, fontSize: size }}>•</Text>} />;
}

export function AppScreen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return <SafeAreaView style={styles.safe} edges={['top']}>
    {scroll ? <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={styles.content}>{children}</View>}
  </SafeAreaView>;
}

export function ScreenHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <View style={styles.header}><View style={{ flex: 1 }}><Text style={styles.title}>{title}</Text>{subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}</View>{action}</View>;
}

export function SectionHeading({ title, action }: { title: string; action?: string }) {
  return <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{title}</Text>{action ? <Text style={styles.sectionAction}>{action}</Text> : null}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ActionButton({ label, icon, onPress, secondary = false }: { label: string; icon: IconName; onPress?: () => void; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, secondary ? styles.actionSecondary : styles.actionPrimary, pressed && { opacity: 0.82, transform: [{ scale: 0.98 }] }]}><AppIcon name={icon} size={16} color={secondary ? ThemeColors.navy : '#FFFFFF'} /><Text style={[styles.actionText, secondary && { color: ThemeColors.navy }]}>{label}</Text></Pressable>;
}

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return <View style={styles.empty}><View style={styles.emptyIcon}><AppIcon name={icon} size={23} color={ThemeColors.blue} /></View><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyBody}>{body}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: ThemeColors.background },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: Spacing.five, paddingTop: Spacing.four, paddingBottom: 36, gap: Spacing.six },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four },
  title: { color: ThemeColors.text, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { color: ThemeColors.muted, fontSize: 14, marginTop: 5 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.three },
  sectionTitle: { color: ThemeColors.text, fontSize: 17, fontWeight: '700' },
  sectionAction: { color: ThemeColors.blue, fontSize: 13, fontWeight: '600' },
  card: { backgroundColor: ThemeColors.surface, borderRadius: 18, borderWidth: 1, borderColor: ThemeColors.border, padding: Spacing.four },
  action: { minHeight: 46, paddingHorizontal: Spacing.four, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  actionPrimary: { backgroundColor: ThemeColors.navy }, actionSecondary: { backgroundColor: '#EDF2F7' },
  actionText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  empty: { backgroundColor: ThemeColors.surface, borderWidth: 1, borderColor: ThemeColors.border, borderRadius: 18, padding: Spacing.seven, alignItems: 'center' },
  emptyIcon: { height: 48, width: 48, borderRadius: 16, backgroundColor: '#EFF4F8', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { color: ThemeColors.text, fontSize: 16, fontWeight: '700' }, emptyBody: { color: ThemeColors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7, maxWidth: 260 },
});
