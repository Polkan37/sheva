import { useIntegrations } from './useIntegrations';

import type {
  YasnoIntegration,
} from '../../entities/Integration/types';

export function useYasno() {
  const {
    integrations,
    loading,
    error,
    isFetching,
  } = useIntegrations();

  const yasno = integrations.find(
    integration => integration.uid === 'yasno',
  ) as YasnoIntegration | undefined;

  return {
    yasno: yasno ?? null,
    loading,
    error,
    isFetching,
  };
}