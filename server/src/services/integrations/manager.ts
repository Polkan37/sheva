import type { FastifyBaseLogger } from 'fastify';

import { db } from '../../db/client.js';
import { integrations } from '../../db/schema.js';

import {
  getIntegrations,
  getIntegrationConfig,
} from './index.js';

const CHECK_INTERVAL_MS = 2_000;
const ERROR_RETRY_INTERVAL_MS = 30_000;

type IntegrationRow = typeof integrations.$inferSelect;

type IntegrationAvailability =
  | 'loading'
  | 'ready'
  | 'degraded'
  | 'error';

type IntegrationSnapshot = {
  data: Record<string, unknown> | null;

  availability: IntegrationAvailability;

  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
};

type IntegrationState = {
  configKey: string;
  snapshot: IntegrationSnapshot;
  nextSyncAt: number;
};

const states = new Map<string, IntegrationState>();

const pendingRequests = new Map<
  string,
  Promise<void>
>();

function getConfigKey(
  integration: IntegrationRow,
): string {
  return JSON.stringify([
    integration.type,
    integration.uid,
    integration.updatedAt,
  ]);
}

function createSnapshot(): IntegrationSnapshot {
  return {
    data: null,
    availability: 'loading',

    lastSyncAt: null,
    lastAttemptAt: null,
    lastError: null,
  };
}

function createState(
  integration: IntegrationRow,
): IntegrationState {
  return {
    configKey: getConfigKey(integration),
    snapshot: createSnapshot(),
    nextSyncAt: 0,
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Unknown integration error';
}


/* Snapshot access */

export function getIntegrationSnapshot(
  integration: IntegrationRow,
): IntegrationSnapshot {
  const state = states.get(integration.id);

  if (
    !state ||
    state.configKey !== getConfigKey(integration)
  ) {
    return createSnapshot();
  }

  return state.snapshot;
}


/* Synchronization */

async function syncIntegration(
  integration: IntegrationRow,
  state: IntegrationState,
  logger: FastifyBaseLogger,
): Promise<void> {
  const config = getIntegrationConfig(
    integration.type,
  );

  const startedAt = Date.now();

  state.snapshot = {
    ...state.snapshot,
    lastAttemptAt: new Date(startedAt).toISOString(),
  };

  try {
    const result = await getIntegrations(
      integration.type,
      integration.id,
    );

    const data: Record<string, unknown> = {
      ...result,
    };

    // Ignore results for removed or changed states.
    if (states.get(integration.id) !== state) {
      return;
    }

    const providerError =
      typeof data.lastError === 'string'
        ? data.lastError
        : null;

    const lastSyncAt =
      typeof data.lastSyncAt === 'string'
        ? data.lastSyncAt
        : providerError
          ? state.snapshot.lastSyncAt
          : new Date().toISOString();

    state.snapshot = {
      data,
      availability: providerError
        ? 'degraded'
        : 'ready',

      lastSyncAt,
      lastAttemptAt:
        state.snapshot.lastAttemptAt,
      lastError: providerError,
    };

    state.nextSyncAt =
      Date.now() +
      (
        providerError
          ? ERROR_RETRY_INTERVAL_MS
          : config?.syncIntervalMs ??
            ERROR_RETRY_INTERVAL_MS
      );

    logger.info(
      {
        integration: integration.uid,
        durationMs: Date.now() - startedAt,
        availability:
          state.snapshot.availability,
      },
      'Integration synchronized',
    );
  } catch (error) {
    if (states.get(integration.id) !== state) {
      return;
    }

    const lastError = getErrorMessage(error);

    state.snapshot = {
      ...state.snapshot,

      availability: state.snapshot.data
        ? 'degraded'
        : 'error',

      lastError,
    };

    state.nextSyncAt =
      Date.now() + ERROR_RETRY_INTERVAL_MS;

    logger.warn(
      {
        integration: integration.uid,
        durationMs: Date.now() - startedAt,
        error: lastError,
      },
      'Integration synchronization failed',
    );
  }
}


/* Manager lifecycle */

export function startIntegrationManager(
  logger: FastifyBaseLogger,
) {
  let stopped = false;

  function tick() {
    if (stopped) return;

    try {
      const enabledIntegrations = db
        .select()
        .from(integrations)
        .all()
        .filter(integration => integration.enabled);

      const enabledIds = new Set(
        enabledIntegrations.map(
          integration => integration.id,
        ),
      );

      // Remove disabled or deleted integrations.
      for (const id of states.keys()) {
        if (!enabledIds.has(id)) {
          states.delete(id);
        }
      }

      for (const integration of enabledIntegrations) {
        let state = states.get(integration.id);

        const configKey = getConfigKey(integration);

        // Register new or reconfigured integrations.
        if (!state || state.configKey !== configKey) {
          state = createState(integration);

          states.set(integration.id, state);
        }

        const pending = pendingRequests.has(
          integration.id,
        );

        if (
          pending ||
          Date.now() < state.nextSyncAt
        ) {
          continue;
        }

        const request = syncIntegration(
          integration,
          state,
          logger,
        ).finally(() => {
          pendingRequests.delete(integration.id);
        });

        pendingRequests.set(
          integration.id,
          request,
        );
      }
    } catch (error) {
      logger.error(
        { err: error },
        'Integration manager tick failed',
      );
    }
  }

  // Initial synchronization.
  tick();

  const timer = setInterval(
    tick,
    CHECK_INTERVAL_MS,
  );

  logger.info('Integration manager started');

  return async function stop() {
    stopped = true;

    clearInterval(timer);

    await Promise.allSettled(
      [...pendingRequests.values()],
    );

    pendingRequests.clear();
    states.clear();

    logger.info('Integration manager stopped');
  };
}