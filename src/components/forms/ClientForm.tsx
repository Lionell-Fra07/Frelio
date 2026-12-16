import { useState } from 'react';
import { uuid } from 'expo';
import { Field } from '@/components/ui/fields';
import { back, T } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';
import type { Client } from '@/types/workspace';
import { FormLayout, emailOK, useDraft } from './FormLayout';
export function ClientForm({ client }: { client?: Client }) {
  const [clientId] = useState(() => client?.id ?? uuid.v4());
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const { mutateClient } = useWorkspace(),
    { draft, field, errors, setErrors } = useDraft(
      client ?? { id: '', name: '', company: '', email: '', phone: '', address: '', notes: '' },
    );
  const save = async () => {
    if (saving) return;
    setFailure('');
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = 'Enter a client name.';
    if (draft.name.trim().length > 200) e.name = 'Use 200 characters or fewer.';
    if (!emailOK(draft.email.trim())) e.email = 'Enter a valid email address.';
    if (draft.phone && !/^\+?[\d() .-]{5,25}$/.test(draft.phone.trim()))
      e.phone = 'Enter a valid phone number.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const item = {
      ...draft,
      id: clientId,
      name: draft.name.trim(),
      company: draft.company.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
    };
    setSaving(true);
    const error = await mutateClient(item, client ? 'edit' : 'create');
    setSaving(false);
    if (error) return setFailure(error);
    back('/clients');
  };
  return (
    <FormLayout
      title={client ? 'Edit client' : 'Add client'}
      save={save}
      saving={saving}
      workspaceLabel="My workspace"
      extra={failure ? <T accessibilityRole="alert">{failure} Tap the button again to retry.</T> : null}
      label={client ? 'Save changes' : 'Add client'}
      error={Object.values(errors).some(Boolean)}
    >
      <Field
        label="Client name"
        value={draft.name}
        onChangeText={(v) => field('name', v)}
        error={errors.name}
        autoCapitalize="words"
      />
      <Field label="Company" value={draft.company} onChangeText={(v) => field('company', v)} />
      <Field
        label="Email"
        value={draft.email}
        onChangeText={(v) => field('email', v)}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Field
        label="Phone"
        value={draft.phone}
        onChangeText={(v) => field('phone', v)}
        error={errors.phone}
        keyboardType="phone-pad"
      />
      <Field label="Address" value={draft.address} onChangeText={(v) => field('address', v)} />
      <Field multiline label="Notes" value={draft.notes} onChangeText={(v) => field('notes', v)} />
    </FormLayout>
  );
}
