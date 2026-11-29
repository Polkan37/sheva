import { useQuery } from '@tanstack/react-query';

import { getRooms } from '../api/rooms';
import { queryKeys } from '../lib/queryKeys';

export function useRooms() {
  const { data } = useQuery({
    queryKey: queryKeys.rooms,
    queryFn: ({ signal }) => getRooms(signal),
    refetchInterval: 60_000,
  });

  return data?.rooms ?? [];
}