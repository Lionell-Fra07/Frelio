import { Back, Screen } from '@/components/ui/primitives';
import { Upcoming } from '@/components/dashboard/HomeSections';
export default function Deadlines() {
  return (
    <Screen detail>
      <Back />
      <Upcoming all />
    </Screen>
  );
}
