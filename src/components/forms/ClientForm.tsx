import { Field } from '@/components/ui/fields';
import { back } from '@/components/ui/primitives';
import { useWorkspace, upsert } from '@/services/workspace';
import { id } from '@/services/ledger';
import type { Client } from '@/types/workspace';
import { FormLayout, emailOK, useDraft } from './FormLayout';
export function ClientForm({ client }: { client?: Client }) {
  const { change } = useWorkspace(),
    { draft, field, errors, setErrors } = useDraft(
      client ?? { id: '', name: '', company: '', email: '', phone: '', address: '', notes: '' },
    );
  const save = () => {
    const e: Record<string, string> = {};
    if (!draft.name.trim()) e.name = 'Enter a client name.';
    if (!emailOK(draft.email.trim())) e.email = 'Enter a valid email address.';
    if (draft.phone && !/^\+?[\d() .-]{5,25}$/.test(draft.phone.trim()))
      e.phone = 'Enter a valid phone number.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const item = {
      ...draft,
      id: client?.id ?? id(),
      name: draft.name.trim(),
      company: draft.company.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
    };
    change(
      (r) => ({ ...r, clients: upsert(r.clients, item) }),
      'client',
      client ? 'Client updated' : 'Client added',
    );
    back('/clients');
  };
  return (
    <FormLayout
      title={client ? 'Edit client' : 'Add client'}
      save={save}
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
