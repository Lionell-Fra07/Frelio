import { uuid } from 'expo';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.generated';
import { currencies, type Invoice, type Records, type Workspace } from '../types/workspace';
import { databaseId } from './clients';
import { ensureActive, projectId } from './project-children';
import { amount, validDate } from './ledger';

type Db = SupabaseClient<Database>;
type Tables = Database['public']['Tables'];
type Document = Omit<Tables['invoices']['Row'], 'created_at' | 'updated_at'> & {
  items: Pick<Tables['invoice_items']['Row'], 'id' | 'name' | 'quantity' | 'rate' | 'position'>[];
};
export class InvoiceConflict extends Error {}

const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function mappedId(parent: string, kind: 'invoice' | 'item', id: string) {
  if (!id?.trim()) throw new InvoiceConflict('Missing invoice or item ID. Check the device copy.');
  return uuidPattern.test(id) ? id.toLowerCase() : uuid.v5(kind + ':' + id, parent);
}

function validate(i: Invoice) {
  const decimal = (value: number, places: number) =>
    Number.isFinite(value) && value >= 0 && Number(value.toFixed(places)) === value;
  if (!i.number?.trim() || i.number.trim().length > 80 ||
      !validDate(i.issue) || !validDate(i.due) || i.due < i.issue ||
      !['Draft', 'Sent', 'Paid'].includes(i.status) ||
      (i.status === 'Paid' ? !validDate(i.paidOn) : !!i.paidOn) ||
      !currencies.includes(i.currency) || !decimal(i.tax, 2) || i.tax > 100 ||
      !decimal(i.discount, 2) || i.discount > 100 ||
      !i.items?.length || i.items.some(l => !l.name?.trim() || l.name.trim().length > 300 ||
        !decimal(l.quantity, 3) || !l.quantity || !decimal(l.rate, 2)) ||
      !Number.isSafeInteger(Math.round(amount(i) * 100)))
    throw new InvoiceConflict('Check the dates, currency, amounts and lines of invoice ' + i.number + '.');
}

function documentFor(workspace: string, records: Records, i: Invoice): Document {
  validate(i);
  const id = mappedId(workspace, 'invoice', i.id);
  const client = records.clients.find(c => c.id === i.clientId);
  const project = records.projects.find(p => p.id === i.projectId);
  // Only an explicit empty link means unassigned. A stale reference needs review.
  if ((i.clientId !== '' && !client) || (i.projectId !== '' && !project))
    throw new InvoiceConflict('Review the missing client or project for invoice ' + i.number + '.');
  const billing = i.billingClient ?? client;
  const items = i.items.map(({ id: key, name, quantity, rate }, position) => ({
    id: mappedId(id, 'item', key), name, quantity, rate, position,
  }));
  if (new Set(items.map(line => line.id)).size !== items.length)
    throw new InvoiceConflict('Duplicate line ID on invoice ' + i.number + '.');
  return {
    id, workspace_id: workspace, number: i.number, status: i.status, currency: i.currency,
    client_id: client ? databaseId(workspace, client.id) : null,
    project_id: project ? projectId(workspace, project.id) : null,
    issue_date: i.issue, due_date: i.due, paid_on: i.paidOn || null,
    discount_percentage: i.discount, tax_percentage: i.tax, notes: i.notes ?? '',
    billing_client_name: billing?.name ?? '', billing_client_company: billing?.company ?? '',
    billing_client_address: billing?.address ?? '', billing_client_email: billing?.email ?? '',
    billing_client_phone: billing?.phone ?? '', items,
  };
}

function sameDocument(a: Document | null, b: Document | null) {
  if (!a || !b) return a === b;
  return (Object.keys(a) as (keyof Document)[]).every(k => k === 'items' || a[k] === b[k]) &&
    a.items.length === b.items.length && a.items.every((line, n) => {
      const other = b.items[n];
      return line.id === other.id && line.position === other.position && line.name === other.name &&
        line.quantity === other.quantity && line.rate === other.rate;
    });
}

// The server compares both documents under a lock and returns the complete
// saved version. Repeating the exact request also resolves a lost response.
async function persist(db: Db, next: Document | null, previous: Document | null, active: () => boolean) {
  for (let attempt = 0; ; attempt++) {
    ensureActive(active);
    let response;
    try {
      response = await db.rpc('save_personal_invoice', { p_document: next, p_previous: previous });
    } catch (error) {
      if (attempt) throw error;
      continue;
    }
    const { data, error } = response;
    if (error) {
      if (error.code === '23505' || error.code === 'P0001')
        throw new InvoiceConflict('Invoice ' + (next ?? previous)?.number + ' conflicts with a saved invoice. Check the number and reload before retrying.');
      if (!attempt && response.status === 0) continue;
      throw error;
    }
    if (!sameDocument(next, data as Document | null))
      throw new InvoiceConflict('The complete invoice could not be verified. Reload before retrying.');
    return;
  }
}

export async function writeInvoice(db: Db, workspace: string, records: Records,
    invoice: Invoice, action: 'create' | 'edit' | 'delete', active: () => boolean) {
  const before = records.invoices.find(v => v.id === invoice.id);
  if(before?.status==='Paid')throw new InvoiceConflict('Paid invoices are locked. Keep the original and request a correction through support.');
  if(action!=='delete' && invoice.status==='Paid' && invoice.paidOn<invoice.issue)throw new InvoiceConflict('Payment cannot precede the issue date.');
  if (action === 'create' ? before : !before)
    throw new InvoiceConflict('Reload this invoice before saving.');
  const next = action === 'delete' ? null : documentFor(workspace, records, invoice);
  const previous = before ? documentFor(workspace, records, before) : null;
  await persist(db, next, previous, active);
}

export async function loadInvoices(db: Db, workspace: string, cache: Workspace, active = () => true, retryReview = false) {
  if (!workspace || cache.clientWorkspaceId !== workspace || cache.projectWorkspaceId !== workspace ||
      (cache.invoiceWorkspaceId && cache.invoiceWorkspaceId !== workspace))
    throw new InvoiceConflict('Sign back into the original workspace to load invoices.');
  const records = cache.personal;
  const clients = new Map(records.clients.map(c => [databaseId(workspace, c.id), c.id]));
  const projects = new Map(records.projects.map(p => [projectId(workspace, p.id), p.id]));
  const aliases = new Map<string, Invoice>();
  const expected = new Map<string, Document>();
  // Only verified documents enter the ledger. Keep rejected originals in
  // this account's partition, outside the list used for monetary summaries.
  const review: NonNullable<Workspace['invoiceReview']> = [];
  const marked = !!cache.invoiceWorkspaceId;
  if (marked) {
    for (const invoice of records.invoices)
      aliases.set(mappedId(workspace, 'invoice', invoice.id), invoice);
    if (!retryReview) review.push(...(cache.invoiceReview ?? []));
  }
  const pending = retryReview ? cache.invoiceReview?.map(r => r.invoice) ?? [] : [];
  const candidates = marked ? pending : records.invoices;
  const seen = new Set<string>();
  for (const invoice of candidates) {
    try {
      const id = mappedId(workspace, 'invoice', invoice.id);
      if (seen.has(id)) throw new InvoiceConflict('Duplicate local invoice ID. Review the device copy.');
      seen.add(id);
      const doc = documentFor(workspace, records, invoice);
      await persist(db, doc, null, active);
      aliases.set(id, invoice);
      expected.set(id, doc);
    } catch (error) {
      if (!(error instanceof InvoiceConflict)) throw error;
      review.push({ invoice, reason: error.message });
    }
  }

  let cursor: string | undefined;
  const invoices: Invoice[] = [];
  for (;;) {
    ensureActive(active);
    let query = db.from('invoice_documents').select('id,document').eq('workspace_id', workspace).order('id').limit(100);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error) throw error;
    for (const { id, document } of data) {
      const row = document as Document;
      const original = aliases.get(id);
      const imported = expected.get(id);
      if (!row || row.id !== id || row.workspace_id !== workspace || (imported && !sameDocument(imported, row)))
        throw new InvoiceConflict('An imported invoice changed. Review the device copy before retrying.');
      expected.delete(id);
      const clientId = row.client_id ? clients.get(row.client_id) : '';
      const project = row.project_id ? projects.get(row.project_id) : '';
      if (clientId === undefined || project === undefined)
        throw new InvoiceConflict('Client or project links changed. Reload the workspace.');
      const lines = new Map(original?.items.map(l => [mappedId(id, 'item', l.id), l.id]));
      const invoice: Invoice = {
        id: original?.id ?? id, number: row.number, clientId, projectId: project,
        currency: row.currency as Invoice['currency'], status: row.status as Invoice['status'],
        issue: row.issue_date, due: row.due_date, paidOn: row.paid_on ?? '',
        discount: row.discount_percentage, tax: row.tax_percentage, notes: row.notes,
        billingClient: { id: clientId, name: row.billing_client_name, company: row.billing_client_company,
          email: row.billing_client_email, phone: row.billing_client_phone, address: row.billing_client_address, notes: '' },
        items: row.items.map(l => ({ id: lines.get(l.id) ?? l.id, name: l.name, quantity: l.quantity, rate: l.rate })),
      };
      validate(invoice);
      invoices.push(invoice);
    }
    if (data.length < 100) break;
    cursor = data[data.length - 1].id;
  }
  if (expected.size) throw new InvoiceConflict('Some invoice lines could not be verified. Retry the import.');
  return { invoices, review };
}
