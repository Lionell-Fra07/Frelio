import { dock } from '@/constants/theme';
import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { WorkspaceNav } from '@/components/navigation/WorkspaceNav';
import { usePalette } from '@/hooks/use-theme';
export default function TabLayout() {
  const { width } = useWindowDimensions(),
    p = usePalette();
  return (
    <Tabs
      tabBar={(props) => <WorkspaceNav {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: width >= dock.desktop ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: p.bg },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="projects" options={{ title: 'Projects' }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients' }} />
      <Tabs.Screen name="finances" options={{ title: 'Finances' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
