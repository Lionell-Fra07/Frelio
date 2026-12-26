import { ExpenseStatus, InvoiceStatus } from '@/components/InvoiceStatus';
import { ProjectStatus } from '@/components/ProjectStatus';
import { ClientStatus } from '@/components/ClientStatus';
import { useLocalSearchParams } from 'expo-router';
import { ClientForm } from '@/components/forms/ClientForm';
import { ExpenseForm } from '@/components/forms/ExpenseForm';
import { InvoiceForm } from '@/components/forms/InvoiceForm';
import { ProjectForm } from '@/components/forms/ProjectForm';
import { TaskForm } from '@/components/forms/TaskForm';
import { Missing } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';
export default function Editor() {
  const { kind, id, clientId, projectId } = useLocalSearchParams<{
      kind: string;
      id?: string;
      clientId?: string;
      projectId?: string;
    }>(),
    { state, records, expensesLoading, expensesError, invoicesLoading, invoicesError, clientsLoading, clientsError, projectsLoading, projectsError, conflictId } = useWorkspace();
  if (kind !== 'client' && (projectsLoading || (projectsError && !(kind === 'project' && id && id === conflictId))))
    return <ProjectStatus detail />;
  switch (kind) {
    case 'client': {
      if (clientsLoading || clientsError) return <ClientStatus detail />;
      const c = records.clients.find((v) => v.id === id);
      return id && !c ? <Missing /> : <ClientForm client={c} />;
    }
    case 'project': {
      const p = records.projects.find((v) => v.id === id);
      return id && !p ? <Missing /> : <ProjectForm project={p} clientId={clientId} />;
    }
    case 'invoice': {
      if (invoicesLoading || invoicesError) return <InvoiceStatus detail />;
      const i = records.invoices.find((v) => v.id === id);
      if(i?.status==='Paid'&&state.mode==='personal')return <Missing title="Paid invoices are locked"/>;
      return id && !i ? (
        <Missing />
      ) : (
        <InvoiceForm invoice={i} projectId={projectId} clientId={clientId} />
      );
    }
    case 'expense': {
      if (expensesLoading || expensesError) return <ExpenseStatus detail />;
      const e = records.expenses.find((v) => v.id === id);
      return id && !e ? <Missing /> : <ExpenseForm expense={e} />;
    }
    case 'task': {
      const p = records.projects.find((v) => v.id === projectId),
        t = p?.tasks.find((v) => v.id === id);
      return !p || (id && !t) ? <Missing /> : <TaskForm project={p} task={t} />;
    }
    default:
      return <Missing />;
  }
}
