import { useQuery } from '@tanstack/react-query';

import { getIntegrations } from '../api/integrations';
import { queryKeys } from '../lib/queryKeys';

const INITIAL_POLL_INTERVAL_MS = 2_000;
const POLL_INTERVAL_MS = 15_000;

export function useIntegrations() {
  const query = useQuery({
    queryKey: queryKeys.integrations,

    queryFn: ({ signal }) =>
      getIntegrations(signal),

    staleTime: POLL_INTERVAL_MS,

    refetchInterval: query => {
      const integrations =
        query.state.data?.integrations;

      const isSynchronizing = integrations?.some(
        integration =>
          integration.availability === 'loading',
      );

      return isSynchronizing
        ? INITIAL_POLL_INTERVAL_MS
        : POLL_INTERVAL_MS;
    },
  });

  return {
    integrations:
      query.data?.integrations ?? [],

    loading: query.isPending,
    isFetching: query.isFetching,
    hasData: query.data !== undefined,

    error: query.isError
      ? 'Failed to load integrations'
      : null,

    refetch: query.refetch,
  };
}