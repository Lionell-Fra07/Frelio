import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Icon, Mark, type IconName } from '@/components/ui/Icon';
import { Avatar, T, Tap, layout } from '@/components/ui/primitives';
import { usePalette } from '@/hooks/use-theme';
import { useWorkspace } from '@/services/workspace';
const tabs: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  projects: { label: 'Projects', icon: 'project' },
  clients: { label: 'Clients', icon: 'client' },
  finances: { label: 'Finances', icon: 'finance' },
  more: { label: 'More', icon: 'more' },
};
export function Wordmark({ dark = false }: { dark?: boolean }) {
  const p = usePalette();
  return (
    <View style={[layout.row, { gap: 7 }]}>
      <View
        style={{
          backgroundColor: '#133640',
          width: 36,
          height: 36,
          borderRadius: 11,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Mark size={33} />
      </View>
      <T
        color={dark ? '#F3FAF7' : p.ink}
        variant="section"
        style={{ fontSize: 27, lineHeight: 34, letterSpacing: -1.4 }}
      >
        Frelio
      </T>
    </View>
  );
}
export function WorkspaceNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { width } = useWindowDimensions(),
    desktop = width >= 1000,
    insets = useSafeAreaInsets(),
    p = usePalette();
  const { state: ws, profile } = useWorkspace();
  return (
    <View
      style={
        desktop
          ? {
              width: 215,
              backgroundColor: '#112C39',
              paddingHorizontal: 18,
              paddingTop: 32 + insets.top,
              paddingBottom: 24 + insets.bottom,
              gap: 28,
            }
          : {
              flexDirection: 'row',
              paddingBottom: insets.bottom,
              paddingTop: 5,
              backgroundColor: p.surface,
              borderTopWidth: 1,
              borderColor: p.border,
            }
      }
    >
      {desktop && (
        <>
          <Wordmark dark />
          <T variant="micro" color="#ADBFCA" style={{ marginTop: 24, marginLeft: 10 }}>
            WORKSPACE
          </T>
        </>
      )}
      <View style={desktop ? { gap: 5, marginTop: -15 } : { flex: 1, flexDirection: 'row' }}>
        {state.routes.map((r, i) => {
          const active = i === state.index,
            item = tabs[r.name];
          if (!item) return null;
          const color = desktop ? (active ? '#AEEDD4' : '#CFDDDE') : active ? p.teal : p.muted;
          return (
            <Tap
              key={r.key}
              role="tab"
              selected={active}
              label={item.label}
              onPress={() => {
                const e = emitter.emit({
                  type: 'tabPress',
                  target: r.key,
                  canPreventDefault: true,
                });
                if (!active && !e.defaultPrevented) navigateToTab(r.key);
              }}
              style={
                desktop
                  ? {
                      ...layout.row,
                      paddingHorizontal: 13,
                      minHeight: 48,
                      backgroundColor: active ? '#244651' : 'transparent',
                      borderRadius: 10,
                    }
                  : {
                      flex: 1,
                      minHeight: 55,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                    }
              }
            >
              <Icon name={item.icon} size={20} color={color} />
              <T color={color} variant={desktop ? 'label' : 'small'}>
                {item.label}
              </T>
              {desktop && active && (
                <View
                  style={{
                    marginLeft: 'auto',
                    height: 6,
                    width: 6,
                    borderRadius: 3,
                    backgroundColor: '#9CE4C9',
                  }}
                />
              )}
            </Tap>
          );
        })}
      </View>
      {desktop && (
        <View style={{ marginTop: 'auto', gap: 16 }}>
          <View style={{ height: 1, backgroundColor: '#38505A' }} />
          <Tap
            label="Open workspace settings"
            onPress={() => router.push('/more')}
            style={layout.row}
          >
            <Avatar name={profile.name || 'F'} size={36} />
            <View style={layout.flex}>
              <T variant="label" color="#F4FAF9">
                {profile.name || 'My workspace'}
              </T>
              <T variant="small" color="#ADBFCA">
                {ws.mode === 'demo' ? 'Demo workspace' : 'Local workspace'}
              </T>
            </View>
            <Icon name="right" color="#ADBFCA" size={14} />
          </Tap>
        </View>
      )}
    </View>
  );
}
