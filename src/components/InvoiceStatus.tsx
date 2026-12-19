import { Back, Button, Screen, T } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';

export function InvoiceStatus({ detail = false }: { detail?: boolean }) {
  const { invoicesError, retryProjects } = useWorkspace();
  const content = (
    <>
      <T accessibilityLiveRegion="polite">{invoicesError || 'Loading invoices…'}</T>
      {!!invoicesError && <Button label="Retry invoices" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/finances" />{content}</Screen> : content;
}

export function ExpenseStatus({ detail = false }: { detail?: boolean }) {
  const { expensesError, retryProjects } = useWorkspace();
  const content = (
    <>
      <T accessibilityLiveRegion="polite">{expensesError || 'Loading expenses…'}</T>
      {!!expensesError && <Button label="Retry expenses" onPress={retryProjects} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/finances" />{content}</Screen> : content;
}
