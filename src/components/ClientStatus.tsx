import { Back, Button, Screen, T } from '@/components/ui/primitives';
import { useWorkspace } from '@/services/workspace';

export function ClientStatus({ detail = false }: { detail?: boolean }) {
  const { clientsError, retryClients } = useWorkspace();
  const content = (
    <>
      <T accessibilityLiveRegion="polite">{clientsError || 'Loading clients…'}</T>
      {!!clientsError && <Button label="Retry" onPress={retryClients} />}
    </>
  );
  return detail ? <Screen detail><Back fallback="/clients" />{content}</Screen> : content;
}
