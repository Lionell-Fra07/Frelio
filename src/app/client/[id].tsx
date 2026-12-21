import Animated from 'react-native-reanimated';
import { appear, reflow } from '@/components/ui/motion';
import { feedback } from '@/components/ui/feedback';
import { InvoiceStatus } from '@/components/InvoiceStatus';
import { ProjectStatus } from '@/components/ProjectStatus';
import { ClientStatus } from '@/components/ClientStatus';
import { useState } from 'react';
import { View, Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { amount, money } from '@/services/ledger';
import { edit, openInvoice, openProject } from '@/services/navigation';
import {
  Avatar,
  Back,
  Button,
  Card,
  Header,
  Missing,
  Row,
  Screen,
  Section,
  T,
  back,
  layout,
} from '@/components/ui/primitives';
import { Confirm } from '@/components/ui/fields';
export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { records, invoicesLoading, invoicesError, mutateClient, notify, clientsLoading, clientsError, projectsLoading, projectsError } = useWorkspace(),
    [showContact, setShowContact] = useState(true),
    [deleting, setDeleting] = useState(false),
    [failure, setFailure] = useState(''),
    [remove, setRemove] = useState(false);
  if (clientsLoading || clientsError) return <ClientStatus detail />;
  const c = records.clients.find((v) => v.id === id);
  if (!c) return <Missing />;
  const projects = records.projects.filter((v) => v.clientId === id),
    invoices = records.invoices.filter((v) => v.clientId === id),
    billed = invoices.filter((v) => v.status !== 'Draft');
  const contact = (uri: string) =>
    Linking.openURL(uri).catch(() => notify('No compatible app could open this contact link.'));
  return (
    <Screen detail>
      <Back fallback="/clients" />
      <View style={layout.row}>
        <Avatar size={58} name={c.name} />
        <View style={layout.flex}><Header title={c.name} subtitle={c.company} eyebrow="Client profile" /></View>
      </View>
      <View style={layout.wrap}>
        {!!c.email && (
          <Button label="Email client" icon="mail" onPress={() => contact('mailto:' + c.email)} />
        )}
        {!!c.phone && (
          <Button
            label="Call client"
            icon="phone"
            secondary
            onPress={() => contact('tel:' + c.phone.replace(/[^\d+]/g, ''))}
          />
        )}
        <Button label="Edit client" icon="edit" secondary onPress={() => edit('client', { id })} />
      </View>
      <Card>
        <Section title="Contact details" action={showContact ? 'Hide' : 'Show'}
          onPress={() => { feedback('selection'); setShowContact(!showContact); }} />
        {showContact && <Animated.View entering={appear} layout={reflow} style={layout.stack}>
        {!!c.email && <Row icon="mail" title="Email" sub={c.email} />}
        {!!c.phone && <Row icon="phone" title="Phone" sub={c.phone} />}
        {!!c.address && <Row title="Location" sub={c.address} />}
        <Row title="Notes" sub={c.notes || 'No notes yet.'} />
        </Animated.View>}
      </Card>
      <Card>
        <Section title="Billing summary" />
        {invoicesLoading || invoicesError ? <InvoiceStatus /> : billed.length ? (
          Array.from(new Set(billed.map((i) => i.currency))).map((cur) => (
            <View key={cur}>
              <Row
                title={'Total billed · ' + cur}
                end={
                  <T variant="heading">
                    {money(
                      billed.filter((i) => i.currency === cur).reduce((n, i) => n + amount(i), 0),
                      cur,
                    )}
                  </T>
                }
              />
              <Row
                title="Outstanding"
                end={
                  <T>
                    {money(
                      billed
                        .filter((i) => i.currency === cur && i.status === 'Sent')
                        .reduce((n, i) => n + amount(i), 0),
                      cur,
                    )}
                  </T>
                }
              />
            </View>
          ))
        ) : (
          <T muted>No issued invoices yet.</T>
        )}
      </Card>
      <Card>
        <Section
          title="Projects"
          action="New project"
          onPress={() => edit('project', { clientId: id })}
        />
        {projectsLoading || projectsError ? <ProjectStatus /> : projects.length ? (
          projects.map((v) => (
            <Row
              key={v.id}
              title={v.name}
              sub={v.status}
              icon="project"
              onPress={() => openProject(v.id)}
            />
          ))
        ) : (
          <T muted>No projects for this client yet.</T>
        )}
      </Card>
      <Card>
        <Section
          title="Invoices"
          action="Create invoice"
          onPress={() => edit('invoice', { clientId: id })}
        />
        {invoicesLoading || invoicesError ? <InvoiceStatus /> : invoices.length ? (
          invoices.map((v) => (
            <Row
              key={v.id}
              title={v.number}
              sub={money(amount(v), v.currency)}
              icon="invoice"
              onPress={() => openInvoice(v.id)}
            />
          ))
        ) : (
          <T muted>No invoices for this client yet.</T>
        )}
      </Card>
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      <Button label={failure ? 'Retry delete' : 'Delete client'} loading={deleting} disabled={projectsLoading} danger icon="trash" onPress={() => setRemove(true)} />
      {remove && (
        <Confirm
          title="Delete client?"
          body="This removes the contact and clears its project assignments. Existing invoices keep a copy of the billing details."
          close={() => setRemove(false)}
          onConfirm={async () => {
            setRemove(false);
            setFailure('');
            setDeleting(true);
            const error = await mutateClient(c, 'delete');
            setDeleting(false);
            if (error) return setFailure(error);
            back('/clients');
          }}
        />
      )}
    </Screen>
  );
}
