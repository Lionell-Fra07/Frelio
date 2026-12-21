import { ClientStatus } from '@/components/ClientStatus';
import { useState } from 'react';
import { View } from 'react-native';
import { useWorkspace } from '@/services/workspace';
import { openClient, edit } from '@/services/navigation';
import { Search } from '@/components/ui/fields';
import {
  Avatar,
  Button,
  Card,
  Choices,
  Empty,
  Header,
  ListScreen,
  T,
  layout,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { usePalette } from '@/hooks/use-theme';
export default function Clients() {
  const {
      records,
      state,
      invoicesLoading,
      invoicesError,
      clientsLoading,
      clientsError,
      projectsLoading,
      projectsError,
    } = useWorkspace(),
    [q, setQ] = useState(''),
    [sort, setSort] = useState('A–Z'),
    p = usePalette();
  const unavailable = clientsLoading || !!clientsError;
  const data = (unavailable ? [] : records.clients)
    .filter((c) =>
      (c.name + ' ' + c.company + ' ' + c.email).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => a.name.localeCompare(b.name) * (sort === 'A–Z' ? 1 : -1));
  return (
    <ListScreen
      grid
      data={data}
      header={
        <>
          <Header
            eyebrow={state.mode === 'demo' ? 'Demo workspace' : 'My workspace'}
            title="Clients"
            subtitle={
              unavailable
                ? undefined
                : records.clients.length +
                  (records.clients.length === 1 ? ' client relationship' : ' client relationships')
            }
          />
          {(unavailable || records.clients.length > 0) && (
            <>
              <Button
                icon="plus"
                label="Add client"
                disabled={unavailable}
                onPress={() => edit('client')}
              />
              <Search placeholder="Search clients, companies or email" value={q} onChange={setQ} />
              <Choices options={['A–Z', 'Z–A']} value={sort} onChange={setSort} />
            </>
          )}
        </>
      }
      render={(c) => {
        const active = records.projects.filter(
            (v) => v.clientId === c.id && v.status === 'Active',
          ).length,
          owed =
            !invoicesLoading &&
            !invoicesError &&
            records.invoices.some((v) => v.clientId === c.id && v.status === 'Sent');
        return (
          <Card onPress={() => openClient(c.id)} label={'Open ' + c.name}>
            <View style={layout.row}>
              <Avatar size={46} name={c.name} />
              <View style={layout.flex}>
                <T variant="heading">{c.name}</T>
                {!!c.company && (
                  <T variant="small" muted>
                    {c.company}
                  </T>
                )}
              </View>
              <Icon name="right" size={16} color={p.muted} />
            </View>
            {!!c.email && (
              <View style={layout.row}>
                <Icon name="mail" color={p.muted} size={15} />
                <T variant="small" muted selectable={false}>
                  {c.email}
                </T>
              </View>
            )}
            <T
              variant="small"
              style={{ borderTopWidth: 1, borderTopColor: p.border, paddingTop: 10 }}
              color={owed ? p.amber : p.teal}
            >
              {projectsLoading || projectsError
                ? 'Project count unavailable'
                : active + (active === 1 ? ' active project' : ' active projects')}
              {owed ? ' · Payment outstanding' : ''}
            </T>
          </Card>
        );
      }}
      empty={
        unavailable ? (
          <ClientStatus />
        ) : (
          <Empty
            icon="client"
            title={q ? 'No matching clients' : 'No clients yet'}
            body={
              q
                ? 'Try another name, company or email.'
                : 'Add a client to keep their projects and invoices together.'
            }
            action={q ? 'Clear search' : 'Add client'}
            onPress={() => (q ? setQ('') : edit('client'))}
          />
        )
      }
    />
  );
}
