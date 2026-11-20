import { meApi } from '../../api/endpoints';
import { useQuery } from '../../lib/useQuery';

export function useProfile() {
  const me = useQuery(() => meApi.get(), []);
  const mine = useQuery(() => meApi.capsules(), []);
  const opened = useQuery(() => meApi.opened(), []);
  return { me, mine, opened };
}
