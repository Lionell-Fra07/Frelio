import { Back, Button, Screen, Skeleton, T } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';

export function ClientStatus({ detail = false }: { detail?: boolean }) {
  const { clientsError, retryClients } = useWorkspace();
  const content = (
    <>
      {clientsError ? <T accessibilityRole="alert">{clientsError}</T> : <Skeleton label="Loading clients…" />}
      {!!clientsError && <Button label="Retry" onPress={retryClients} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/clients" />{content}</Screen> : content;
}
