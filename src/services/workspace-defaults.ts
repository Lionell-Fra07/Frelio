import type { Profile, Records, Workspace } from '@/types/workspace';

export function emptyRecords(): Records {
  return { clients: [], projects: [], invoices: [], expenses: [], activity: [], seenAt: 0 };
}

export const blankProfile: Profile = {
  name: '',
  title: '',
  email: '',
  business: '',
  businessEmail: '',
  phone: '',
  address: '',
  currency: 'USD',
  prefix: 'INV',
  terms: '14',
  invoiceNotes: '',
};

export function initialWorkspace(): Workspace {
  return {
    version: 1,
    mode: 'personal',
    onboarded: false,
    demo: emptyRecords(),
    personal: emptyRecords(),
    profile: { ...blankProfile },
    demoProfile: { ...blankProfile },
    preferences: { appearance: 'System', deadlines: true, invoices: true, payments: true },
  };
}
