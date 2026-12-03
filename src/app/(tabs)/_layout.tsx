import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import { ThemeColors } from '@/constants/theme';

const icons: Record<string, { ios: SFSymbol; android: any; web: any }> = { index: { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }, projects: { ios: 'folder', android: 'folder', web: 'folder' }, clients: { ios: 'person.2', android: 'group', web: 'group' }, finances: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }, more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' } };

export default function TabLayout() {
  return <Tabs screenOptions={({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: ThemeColors.navy,
    tabBarInactiveTintColor: ThemeColors.muted,
    tabBarLabelStyle: { fontSize: 10, fontWeight: '600', marginTop: 1 },
    tabBarStyle: { height: 62, paddingTop: 6, paddingBottom: 5, backgroundColor: ThemeColors.surface, borderTopColor: ThemeColors.border },
    tabBarIcon: ({ color }) => <SymbolView name={icons[route.name as keyof typeof icons]} size={20} tintColor={color} />,
  })}>
    <Tabs.Screen name="index" options={{ title: 'Home' }} />
    <Tabs.Screen name="projects" options={{ title: 'Projects' }} />
    <Tabs.Screen name="clients" options={{ title: 'Clients' }} />
    <Tabs.Screen name="finances" options={{ title: 'Finances' }} />
    <Tabs.Screen name="more" options={{ title: 'More' }} />
  </Tabs>;
}
