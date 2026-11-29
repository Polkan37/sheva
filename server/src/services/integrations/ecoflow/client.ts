
import { createHmac, randomInt } from 'node:crypto';

const DEFAULT_BASE_URL = 'https://api-e.ecoflow.com';
const REQUEST_TIMEOUT_MS = 10_000;

interface EcoFlowResponse<T> {
  code: string | number;
  message: string;
  data: T;
}

export interface EcoFlowDevice {
  sn: string;
  deviceName: string;
  online: number;
}

export type EcoFlowQuota = Record<string, unknown>;

type QueryParams = Record<string, string>;

function getConfig() {
  const baseUrl =
    process.env.ECOFLOW_BASE_URL || DEFAULT_BASE_URL;

  const accessKey = process.env.ECOFLOW_ACCESS_KEY;
  const secretKey = process.env.ECOFLOW_SECRET_KEY;

  if (!accessKey || !secretKey) {
    throw new Error('Missing EcoFlow API credentials');
  }

  return {
    baseUrl,
    accessKey,
    secretKey,
  };
}

function createHeaders(
  accessKey: string,
  secretKey: string,
  params: QueryParams,
): Record<string, string> {
  const nonce = String(
    randomInt(100000, 1000000),
  );

  const timestamp = String(Date.now());

  const signString = [
    ...Object.entries(params)
      .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, value]) => `${key}=${value}`),

    `accessKey=${accessKey}`,
    `nonce=${nonce}`,
    `timestamp=${timestamp}`,
  ].join('&');

  const sign = createHmac('sha256', secretKey)
    .update(signString)
    .digest('hex');

  return {
    Accept: 'application/json',
    accessKey,
    nonce,
    timestamp,
    sign,
  };
}

async function request<T>(
  path: string,
  params: QueryParams = {},
): Promise<T> {
  const {
    baseUrl,
    accessKey,
    secretKey,
  } = getConfig();

  const url = new URL(path, baseUrl);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  let response: Response;

  try {
    response = await fetch(url, {
      method: 'GET',

      headers: createHeaders(
        accessKey,
        secretKey,
        params,
      ),

      signal: AbortSignal.timeout(
        REQUEST_TIMEOUT_MS,
      ),

      redirect: 'error',
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (
        error.name === 'TimeoutError' ||
        error.name === 'AbortError'
      )
    ) {
      throw new Error('EcoFlow API request timed out');
    }

    throw new Error('EcoFlow API connection failed');
  }

  if (!response.ok) {
    throw new Error(
      `EcoFlow API returned HTTP ${response.status}`,
    );
  }

  let result: EcoFlowResponse<T>;

  try {
    result = await response.json() as EcoFlowResponse<T>;
  } catch {
    throw new Error('Invalid EcoFlow API response');
  }

  if (!result || typeof result !== 'object') {
    throw new Error('Invalid EcoFlow API response');
  }

  if (String(result.code) !== '0') {
    throw new Error(
      `EcoFlow API error: ${result.code}`,
    );
  }

  if (result.data == null) {
    throw new Error('EcoFlow API returned empty data');
  }

  return result.data;
}

export async function getEcoFlowDevices():
  Promise<EcoFlowDevice[]> {
  const devices = await request<EcoFlowDevice[]>(
    '/iot-open/sign/device/list',
  );

  if (!Array.isArray(devices)) {
    throw new Error('Invalid EcoFlow device list');
  }

  return devices;
}

export async function getEcoFlowQuota(
  sn: string,
): Promise<EcoFlowQuota> {
  if (!sn.trim()) {
    throw new Error('Missing EcoFlow serial number');
  }

  const quota = await request<EcoFlowQuota>(
    '/iot-open/sign/device/quota/all',
    { sn },
  );

  if (
    typeof quota !== 'object' ||
    quota === null ||
    Array.isArray(quota)
  ) {
    throw new Error('Invalid EcoFlow telemetry');
  }

  return quota;
}
