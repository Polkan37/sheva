import { getYasnoIntegrationData } from './yasno.js';
import { getUkrHmcWeather } from './ukrhmc.js';
import { getEcoFlowIntegrationData } from './ecoflow/index.js';

type IntegrationHandler = {
  type: string;
  syncIntervalMs: number;
  handler: (integrationId: string) => Promise<object>;
};

const integrationRegistry: IntegrationHandler[] = [
  {
    type: 'power_outages',
    syncIntervalMs: 5 * 60_000,
    handler: getYasnoIntegrationData,
  },
  {
    type: 'weather',
    syncIntervalMs: 15 * 60_000,
    handler: getUkrHmcWeather,
  },
  {
    type: 'ecoflow',
    syncIntervalMs: 60_000,
    handler: getEcoFlowIntegrationData,
  },
];

export function getIntegrationConfig(type: string) {
  return integrationRegistry.find(
    integration => integration.type === type,
  );
}

export async function getIntegrations(
  type: string,
  integrationId: string,
) {
  const integration = getIntegrationConfig(type);

  if (!integration) {
    throw new Error(
      `Unsupported integration type: ${type}`,
    );
  }

  return integration.handler(integrationId);
}