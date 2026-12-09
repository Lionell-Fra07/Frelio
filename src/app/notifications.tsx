import { useEffect } from 'react';
import { Back, Card, Empty, Header, Row, Screen } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';
import { relative } from '@/services/ledger';
export default function Notifications() {
  const { records, state, update } = useWorkspace(),
    latest = records.activity.reduce((n, v) => Math.max(n, v.at), 0);
  useEffect(() => {
    if (latest > records.seenAt)
      update((s) => ({ ...s, [state.mode]: { ...s[state.mode], seenAt: latest } }));
  }, [latest, records.seenAt, state.mode, update]);
  return (
    <Screen detail>
      <Back />
      <Header title="Notifications" subtitle="Updates from this workspace." />
      {records.activity.length ? (
        <Card>
          {records.activity.map((v) => (
            <Row key={v.id} title={v.title} icon={v.kind} sub={relative(v.at)} />
          ))}
        </Card>
      ) : (
        <Empty
          icon="bell"
          title="You’re all caught up"
          body="Workspace updates will appear here as you add and manage records."
        />
      )}
    </Screen>
  );
}
