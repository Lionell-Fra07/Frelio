import { feedback } from '@/components/ui/feedback';
import { usePalette } from '@/hooks/use-theme';
import { ClientStatus } from '@/components/ClientStatus';
import { useState } from 'react';
import { Switch } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useWorkspace } from '@/services/workspace';
import { currencies, type Profile } from '@/types/workspace';
import { FormLayout, emailOK, useDraft } from '@/components/forms/FormLayout';
import { Back, Card, Header, Missing, Row, Screen, T, back } from '@/components/ui/primitives';
import { Field, Select, optionsOf } from '@/components/ui/fields';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
const copy: Record<string, [string, string][]> = {
  help: [
    [
      'Getting started',
      'Use Home’s quick actions to add a client, create a project and issue your first invoice.',
    ],
    [
      'Managing a project',
      'Open the project to add tasks. Use the actions menu to edit details or change its status.',
    ],
    [
      'Recording a payment',
      'Open an invoice in Finances and choose Mark as paid. Its total is included in income for the payment date.',
    ],
    [
      'Local storage',
      'Personal business records sync to your account. Demo records, activity, introduction progress and appearance are stored on this device.',
    ],
  ],
  privacy: [
    [
      'Privacy policy',
      'A published privacy policy will be available before the production service launches.',
    ],
    [
      'This local workspace',
      'Profile details, preferences and business records are stored on this device.',
    ],
  ],
  terms: [
    [
      'Terms of service',
      'Production terms of service have not been published. This preview provides a local workspace for testing freelance business workflows.',
    ],
  ],
  about: [
    [
      'Frelio',
      'A workspace for independent professionals to organize client relationships, projects and finances.',
    ],
    [
      'About this version',
      'Personal work syncs to your account. Demo records stay on this device.',
    ],
  ],
};
const pages: Record<string, string> = {
  profile: 'Edit profile',
  business: 'Business settings',
  invoicing: 'Invoice preferences',
  notifications: 'Notification preferences',
  help: 'Help and support',
  privacy: 'Privacy policy',
  terms: 'Terms of service',
  about: 'About Frelio',
};
export default function Settings() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const { clientsLoading, clientsError } = useWorkspace();
  if (['profile', 'business', 'invoicing'].includes(section) && (clientsLoading || clientsError))
    return <ClientStatus detail />;
  return <SettingsSection key={section} section={section} />;
}

function SettingsSection({ section }: { section: string }) {
  const p = usePalette();
  const { profile, saveProfile, state, update, notify } = useWorkspace();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const { draft: d, field, errors, setErrors } = useDraft<Profile>(profile);
  if (!pages[section]) return <Missing title="Page unavailable" />;
  if (copy[section])
    return (
      <Screen detail>
        <Back fallback="/more" />
        <Wordmark />
        <Header title={pages[section]} />
        {copy[section].map(([title, value]) => (
          <Card key={title}>
            <T variant="heading">{title}</T>
            <T muted>{value}</T>
          </Card>
        ))}
      </Screen>
    );
  if (section === 'notifications')
    return (
      <Screen detail>
        <Back fallback="/more" />
        <Header
          title="Notification preferences"
          subtitle="These choices are saved on this device. Reminders and payment alerts are not sent in this beta. The bell shows workspace activity."
        />
        <Card>
          {(
            [
              ['deadlines', 'Deadline reminders'],
              ['invoices', 'Invoice reminders'],
              ['payments', 'Payment notifications'],
            ] as const
          ).map(([key, title]) => (
            <Row
              key={key}
              title={title}
              end={
                <Switch
                  accessibilityLabel={title}
                  trackColor={{ false: p.border, true: p.teal }}
                  ios_backgroundColor={p.border}
                  value={state.preferences[key]}
                  onValueChange={(v) => {
                    feedback('selection');
                    update((s) => ({ ...s, preferences: { ...s.preferences, [key]: v } }));
                  }}
                />
              }
            />
          ))}
        </Card>
      </Screen>
    );
  const save = async () => {
    const e: Record<string, string> = {};
    if (section === 'profile' && !emailOK(d.email)) e.email = 'Enter a valid email address.';
    if (section === 'business' && !emailOK(d.businessEmail))
      e.businessEmail = 'Enter a valid business email.';
    if (section === 'invoicing' && !/^[A-Za-z0-9-]{1,12}$/.test(d.prefix))
      e.prefix = 'Use 1–12 letters, digits or hyphens.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const message = await saveProfile(d, section);
    setSaving(false);
    if (message) return setFailure(message);
    notify('Settings saved', 'saved');
    back('/more');
  };
  return (
    <FormLayout title={pages[section]} save={save} saving={saving} error={Object.values(errors).some(Boolean)}>
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      {section === 'profile' ? (
        <>
          <Field label="Full name" value={d.name} onChangeText={(v) => field('name', v)} />
          <Field
            label="Contact email (does not change sign-in)"
            keyboardType="email-address"
            autoCapitalize="none"
            value={d.email}
            onChangeText={(v) => field('email', v)}
            error={errors.email}
          />
          <Field
            label="Professional title"
            value={d.title}
            onChangeText={(v) => field('title', v)}
          />
        </>
      ) : section === 'business' ? (
        <>
          <Field
            label="Business name"
            value={d.business}
            onChangeText={(v) => field('business', v)}
          />
          <Field
            label="Business email"
            keyboardType="email-address"
            autoCapitalize="none"
            value={d.businessEmail}
            error={errors.businessEmail}
            onChangeText={(v) => field('businessEmail', v)}
          />
          <Field
            label="Business phone"
            keyboardType="phone-pad"
            value={d.phone}
            onChangeText={(v) => field('phone', v)}
          />
          <Field
            label="Business address"
            multiline
            value={d.address}
            onChangeText={(v) => field('address', v)}
          />
        </>
      ) : (
        <>
          <Select
            label="Default currency"
            options={optionsOf(currencies)}
            value={d.currency}
            onChange={(v) => field('currency', v as Profile['currency'])}
          />
          <T variant="small" muted>
            Used for new records and financial summaries. Existing records keep their original
            currency.
          </T>
          <Field
            label="Invoice prefix"
            value={d.prefix}
            onChangeText={(v) => field('prefix', v)}
            error={errors.prefix}
          />
          <Select
            label="Default payment terms"
            options={['0', '7', '14', '30', '60', '90'].map((id) => ({
              id,
              name: id === '0' ? 'Due on receipt' : id + ' days',
            }))}
            value={d.terms}
            onChange={(v) => field('terms', v)}
          />
          <Field
            label="Default invoice notes"
            multiline
            value={d.invoiceNotes}
            onChangeText={(v) => field('invoiceNotes', v)}
          />
        </>
      )}
    </FormLayout>
  );
}
