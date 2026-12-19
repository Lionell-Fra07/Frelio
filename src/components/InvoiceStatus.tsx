import { Back, Button, Screen, Skeleton, T } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';

export function InvoiceStatus({ detail = false }: { detail?: boolean }) {
  const { invoicesError, retryProjects } = useWorkspace();
  const content = (
    <>
      {invoicesError ? <T accessibilityRole="alert">{invoicesError}</T> : <Skeleton label="Loading invoices…" />}
      {!!invoicesError && <Button label="Retry invoices" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/finances" />{content}</Screen> : content;
}

export function ExpenseStatus({ detail = false }: { detail?: boolean }) {
  const { expensesError, retryProjects } = useWorkspace();
  const content = (
    <>
      {expensesError ? <T accessibilityRole="alert">{expensesError}</T> : <Skeleton label="Loading expenses…" />}
      {!!expensesError && <Button label="Retry expenses" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/finances" />{content}</Screen> : content;
}
