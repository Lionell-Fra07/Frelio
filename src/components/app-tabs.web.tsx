import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { Pressable, View, StyleSheet } from 'react-native';

import { ThemeColors, Spacing } from '@/constants/theme';
import { AppIcon } from '@/components/ui/primitives';

import { ThemedText } from './themed-text';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%', paddingBottom: 66 }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/(tabs)" asChild><TabButton icon="square.grid.2x2">Home</TabButton></TabTrigger>
          <TabTrigger name="projects" href="/projects" asChild><TabButton icon="folder">Projects</TabButton></TabTrigger>
          <TabTrigger name="clients" href="/clients" asChild><TabButton icon="person.2">Clients</TabButton></TabTrigger>
          <TabTrigger name="finances" href="/finances" asChild><TabButton icon="chart.bar">Finances</TabButton></TabTrigger>
          <TabTrigger name="more" href="/more" asChild><TabButton icon="ellipsis">More</TabButton></TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, icon, ...props }: TabTriggerSlotProps & { icon: 'square.grid.2x2' | 'folder' | 'person.2' | 'chart.bar' | 'ellipsis' }) {
  return (
    <Pressable onPress={props.onPress} onLayout={props.onLayout} onLongPress={props.onLongPress} accessibilityRole={props.accessibilityRole} accessibilityState={props.accessibilityState} style={({ pressed }) => [styles.tabButtonView, isFocused && styles.tabFocused, pressed && styles.pressed]}>
      <AppIcon name={icon} size={17} color={isFocused ? ThemeColors.navy : ThemeColors.muted} />
      <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'}>{children}</ThemedText>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      {props.children}
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    width: '100%',
    bottom: 0,
    backgroundColor: ThemeColors.surface,
    borderTopWidth: 1,
    borderTopColor: ThemeColors.border,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.one,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.one,
    borderRadius: Spacing.two,
  },
  tabFocused: { backgroundColor: '#EFF3F7' },
});
