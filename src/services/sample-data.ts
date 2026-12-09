import type { Client, Profile, Project, Records, Workspace, Invoice } from '../types/workspace';
import { iso, offsetDate } from './ledger';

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
  const now = new Date();
  const clients: Client[] = [
    ['c1', 'Maya Ellis', 'Forma Studio', 'maya@forma.example'],
    ['c2', 'Elliot Chen', 'Northline', 'elliot@northline.example'],
    ['c3', 'Nora Reed', 'Fieldwork', 'nora@fieldwork.example'],
    ['c4', 'Sam Brooks', 'Still House', 'sam@stillhouse.example'],
  ].map(([id, name, company, email]) => ({
    id,
    name,
    company,
    email,
    phone: '',
    address: '',
    notes: '',
  }));
  const projects: Project[] = [
    [
      'p1',
      'Brand identity system',
      'A visual identity and brand guidelines for the next chapter of Forma Studio.',
      'Visual direction review',
    ],
    [
      'p2',
      'E-commerce website',
      'An editorial storefront and streamlined shopping experience for Northline.',
      'Storefront prototype',
    ],
    [
      'p3',
      'Spring campaign',
      'Art direction and launch assets for the new Fieldwork collection.',
      'Campaign concept',
    ],
    ['p4', 'Studio lookbook', 'A print and digital lookbook for Still House.', 'Kickoff meeting'],
  ].map(([id, name, description, task], i) => ({
    id,
    name,
    description,
    clientId: clients[i].id,
    start: offsetDate(-18 + i),
    due: offsetDate(12 + i * 4),
    budget: [6400, 8200, 3600, 1800][i],
    currency: 'USD',
    status: i === 3 ? 'Planning' : 'Active',
    priority: i === 0 ? 'High' : 'Normal',
    notes: 'Share a progress update after each review.',
    milestones: ['Direction approved', 'Final delivery'],
    tasks: ['Discovery', 'Research', task, 'Client handoff'].map((name, j) => ({
      id: id + 't' + j,
      name,
      priority: j === 2 ? 'High' : 'Normal',
      due: offsetDate(
        j === 2 ? i + 1 : j === 3 ? 12 + i * 4 : i === 3 ? 5 + j : i === 1 && j === 1 ? 3 : -2,
      ),
      done: i !== 3 && j < (i === 1 ? 1 : 2),
      notes: '',
    })),
  }));
  const invoices: Invoice[] = [2850, 4200, 3650, 5800, 4950, 6450, 2400, 1650, 950].map(
    (rate, i) => {
      const paid = i < 6;
      const issue = paid
        ? iso(new Date(now.getFullYear(), now.getMonth() - 5 + i, 1))
        : offsetDate(-10);
      return {
        id: 'i' + i,
        number: 'INV-' + (1020 + i),
        clientId: clients[i % 4].id,
        projectId: projects[i % 4].id,
        issue,
        due: i === 6 ? offsetDate(-2) : offsetDate(14, new Date(issue + 'T12:00:00')),
        status: paid ? 'Paid' : i === 8 ? 'Draft' : 'Sent',
        paidOn: paid ? issue : '',
        items: [{ id: 'l' + i, name: projects[i % 4].name, quantity: 1, rate }],
        currency: 'USD',
        discount: 0,
        tax: 0,
        notes: 'Thank you for working with our studio.',
      };
    },
  );
  const demo: Records = {
    ...emptyRecords(),
    clients,
    projects,
    invoices,
    expenses: invoices.slice(0, 6).map((v, i) => ({
      id: 'e' + i,
      name: i % 2 ? 'Studio software subscription' : 'Workspace rental',
      amount: i % 2 ? 85 : 320,
      category: i % 2 ? 'Software' : 'Office',
      date: v.issue,
      projectId: '',
      currency: 'USD',
    })),
    activity: [
      {
        id: 'a1',
        title: 'Payment recorded · ' + invoices[5].number,
        kind: 'invoice',
        at: new Date(invoices[5].paidOn + 'T00:00:00').getTime(),
      },
      {
        id: 'a2',
        title: 'Brand identity system created',
        kind: 'project',
        at: new Date(projects[0].start + 'T12:00:00').getTime(),
      },
    ],
  };
  return {
    version: 1,
    mode: 'demo',
    onboarded: false,
    demo,
    personal: emptyRecords(),
    profile: { ...blankProfile },
    demoProfile: {
      ...blankProfile,
      name: 'Alex Morgan',
      title: 'Independent designer',
      business: 'Morgan Design',
      email: 'alex@morgan.example',
    },
    preferences: { appearance: 'System', deadlines: true, invoices: true, payments: true },
  };
}
