import { useQuery } from '@tanstack/react-query';
import { getIntegrations } from '../api/integrations';
import { queryKeys } from '../lib/queryKeys';

export function useIntegrations() {
  const query = useQuery({
    queryKey: queryKeys.integrations,
    queryFn: ({ signal }) => getIntegrations(signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  return {
    integrations: query.data?.integrations ?? [],
    loading: query.isPending,
    isFetching: query.isFetching,
    hasData: query.data !== undefined,
    error: query.isError
      ? 'Failed to load integrations'
      : null,
    refetch: query.refetch,
  };
}