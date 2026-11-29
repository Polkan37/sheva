import { useQuery } from '@tanstack/react-query';

import { getPowerState } from '../api/power';
import { queryKeys } from '../lib/queryKeys';

export function usePowerState(uid: string) {
  const query = useQuery({
    queryKey: queryKeys.power.state(uid),
    queryFn: ({ signal }) => getPowerState(uid, signal),
    enabled: Boolean(uid),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  return {
    state: query.data ?? null,
    loading: query.isLoading,
    isFetching: query.isFetching,
    error: query.isError
      ? query.error.message
      : null,
  };
}