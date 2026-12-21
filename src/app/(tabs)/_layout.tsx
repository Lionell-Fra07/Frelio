import { useMotionPreference } from '@/hooks/use-motion-preference';
import { dock } from '@/constants/theme';
import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { WorkspaceNav } from '@/components/navigation/WorkspaceNav';
import { usePalette } from '@/hooks/use-theme';
export default function TabLayout() {
  const reduced = useMotionPreference();
  const { width } = useWindowDimensions(),
    p = usePalette();
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <WorkspaceNav {...props} />}
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'fade',
        tabBarPosition: width >= dock.desktop ? 'left' : 'bottom',
        sceneStyle: { backgroundColor: p.bg },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="clients" options={{ title: 'Clients' }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI' }} />
      <Tabs.Screen name="projects" options={{ title: 'Projects' }} />
      <Tabs.Screen name="finances" options={{ title: 'Finances' }} />
    </Tabs>
  );
}
