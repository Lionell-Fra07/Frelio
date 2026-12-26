export const currencies = ['USD', 'ZAR', 'EUR', 'GBP', 'CAD', 'AUD'] as const;
export type Currency = (typeof currencies)[number];
export const statuses = ['Active', 'Planning', 'Completed', 'On hold'] as const;
export const priorities = ['Normal', 'High', 'Low'] as const;
export const categories = [
  'Software',
  'Equipment',
  'Travel',
  'Marketing',
  'Office',
  'Other',
] as const;
export type Priority = (typeof priorities)[number];
export type Client = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
};
export type Task = {
  id: string;
  name: string;
  due: string;
  priority: Priority;
  notes: string;
  done: boolean;
};
export type Project = {
  id: string;
  name: string;
  clientId: string;
  description: string;
  start: string;
  due: string;
  currency: Currency;
  budget: number;
  status: (typeof statuses)[number];
  priority: Priority;
  notes: string;
  tasks: Task[];
  milestones: string[];
  // Ordered identities for the line-based editor. Dates and completion stay on the same rows.
  milestoneRows?: { id: string; name: string; position: number }[];
};
export type Item = { id: string; name: string; quantity: number; rate: number };
export type Invoice = {
  billingClient?: Client;
  id: string;
  number: string;
  clientId: string;
  projectId: string;
  issue: string;
  due: string;
  paidOn: string;
  status: 'Draft' | 'Sent' | 'Paid';
  currency: Currency;
  items: Item[];
  discount: number;
  tax: number;
  notes: string;
};
export type Expense = {
  id: string;
  name: string;
  category: (typeof categories)[number];
  amount: number;
  currency: Currency;
  date: string;
  projectId: string;
};
export type Activity = {
  id: string;
  title: string;
  at: number;
  kind: 'project' | 'client' | 'invoice' | 'expense' | 'task';
};
export type Records = {
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  expenses: Expense[];
  activity: Activity[];
  seenAt: number;
};
export type Profile = {
  name: string;
  email: string;
  title: string;
  business: string;
  businessEmail: string;
  phone: string;
  address: string;
  currency: Currency;
  prefix: string;
  terms: string;
  invoiceNotes: string;
};
export type Preferences = {
  appearance: 'System' | 'Light' | 'Dark';
  deadlines: boolean;
  invoices: boolean;
  payments: boolean;
};
export type Workspace = {
  version: 1;
  recoveryCopy?: boolean;
  clientWorkspaceId?: string;
  projectWorkspaceId?: string;
  childWorkspaceId?: string;
  useProfileCurrency?: boolean;
  syncedSections?: string[];
  introduction?: { step: number; name?: string; currency?: Currency; choice?: string };
  expenseWorkspaceId?: string;
  expenseReview?: { expense: Expense; reason: string; unresolvedProject?: boolean }[];
  invoiceWorkspaceId?: string;
  invoiceReview?: { invoice: Invoice; reason: string }[];
  pendingProject?: Project;
  mode: 'demo' | 'personal';
  onboarded: boolean;
  demo: Records;
  personal: Records;
  demoProfile: Profile;
  profile: Profile;
  preferences: Preferences;
};
