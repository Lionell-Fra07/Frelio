import { AppScreen, EmptyState, ScreenHeader, ActionButton } from '@/components/ui/primitives';
import type { ReactNode } from 'react';
import { View } from 'react-native';

export function PlaceholderScreen({ title, subtitle, icon, emptyTitle, body, action }: { title: string; subtitle: string; icon: 'folder' | 'person.2' | 'chart.bar' | 'gearshape'; emptyTitle: string; body: string; action?: ReactNode }) {
  return <AppScreen><ScreenHeader title={title} subtitle={subtitle} />{action ? <View>{action}</View> : null}<EmptyState icon={icon} title={emptyTitle} body={body} /></AppScreen>;
}
