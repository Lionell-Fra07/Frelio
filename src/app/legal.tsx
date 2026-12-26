import { useLocalSearchParams } from 'expo-router';
import { Policies } from '@/components/auth/Policies';
export default function Legal() {
  const { page } = useLocalSearchParams();
  return <Policies terms={page === 'terms'} />;
}
