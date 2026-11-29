import { useQuery } from '@tanstack/react-query';

import { getDevices } from '../api/devices';
import { queryKeys } from '../lib/queryKeys';

export function useDevices() {
  const query = useQuery({
    queryKey: queryKeys.devices,
    queryFn: ({ signal }) => getDevices(signal),
    refetchInterval: 60_000,
  });

  return {
    devices: query.data?.devices ?? [],
    isLoading: query.isPending,
    isFetching: query.isFetching,
    error: query.error,
  };
}