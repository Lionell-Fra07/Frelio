import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppIcon, AppScreen, Card, SectionHeading, ScreenHeader, ActionButton } from '@/components/ui/primitives';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { ThemeColors } from '@/constants/theme';
import { dashboardMetrics, recentActivity, upcomingDeadlines } from '@/services/sample-data';

export default function HomeScreen() {
  return <AppScreen>
    <ScreenHeader title="Good morning, Alex" subtitle="Here’s your business at a glance." action={<Pressable style={styles.avatar} accessibilityLabel="Open profile"><Text style={styles.avatarText}>A</Text></Pressable>} />
    <View style={styles.sampleNotice}><AppIcon name="sparkles" size={14} color={ThemeColors.blue} /><Text style={styles.sampleText}>Sample workspace · Your data will appear here</Text></View>
    <View>
      <SectionHeading title="Overview" action="This month⌄" />
      <View style={styles.metrics}>{dashboardMetrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}</View>
    </View>
    <View>
      <SectionHeading title="Quick actions" />
      <View style={styles.actions}><ActionButton label="New project" icon="plus" onPress={() => router.push('/projects')} /><ActionButton label="Create invoice" icon="doc.text" secondary onPress={() => router.push('/finances')} /></View>
    </View>
    <View>
      <SectionHeading title="Upcoming deadlines" action="View calendar" />
      <Card style={{ paddingVertical: 4 }}>{upcomingDeadlines.map((item, index) => <View key={item.id} style={[styles.deadline, index < upcomingDeadlines.length - 1 && styles.separator]}><View style={styles.deadlineIcon}><AppIcon name="calendar" size={16} color={ThemeColors.blue} /></View><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{item.title}</Text><Text style={styles.itemSub}>{item.client}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={[styles.due, item.daysLeft === 0 && { color: ThemeColors.warning }]}>{item.due}</Text><Text style={styles.itemSub}>{item.daysLeft === 0 ? 'Due today' : `In ${item.daysLeft} days`}</Text></View></View>)}</Card>
    </View>
    <View>
      <SectionHeading title="Recent activity" action="See all" />
      <Card style={{ paddingVertical: 4 }}>{recentActivity.map((item, index) => <View key={item.id} style={[styles.activity, index < recentActivity.length - 1 && styles.separator]}><View style={[styles.activityDot, { backgroundColor: item.tone === 'teal' ? ThemeColors.teal : item.tone === 'amber' ? ThemeColors.warning : ThemeColors.blue }]} /><View style={{ flex: 1 }}><Text style={styles.itemTitle}>{item.title}</Text><Text style={styles.itemSub}>{item.detail}</Text></View><Text style={styles.time}>{item.time}</Text></View>)}</Card>
    </View>
  </AppScreen>;
}

const styles = StyleSheet.create({ avatar: { height: 42, width: 42, borderRadius: 15, backgroundColor: '#E4EDF4', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: ThemeColors.navy, fontWeight: '700', fontSize: 16 }, sampleNotice: { backgroundColor: '#EDF3F8', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-start' }, sampleText: { color: ThemeColors.navySoft, fontSize: 11, fontWeight: '500' }, metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, actions: { flexDirection: 'row', gap: 10 }, deadline: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }, activity: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }, separator: { borderBottomWidth: 1, borderBottomColor: ThemeColors.border }, deadlineIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#EFF4F8', alignItems: 'center', justifyContent: 'center' }, itemTitle: { color: ThemeColors.text, fontSize: 13, fontWeight: '600' }, itemSub: { color: ThemeColors.muted, fontSize: 11, marginTop: 4 }, due: { color: ThemeColors.navySoft, fontSize: 12, fontWeight: '600' }, activityDot: { height: 9, width: 9, borderRadius: 5 }, time: { color: ThemeColors.muted, fontSize: 10, alignSelf: 'flex-start', marginTop: 3 } });
