
import {
  getEcoFlowDevices,
  getEcoFlowQuota,
  type EcoFlowQuota,
} from './client.js';

const CACHE_TTL_MS = 60_000;
const ERROR_CACHE_TTL_MS = 30_000;
const POWER_THRESHOLD_WATTS = 5;

export type EcoFlowStatus =
  | 'charging'
  | 'discharging'
  | 'idle'
  | 'unknown';

export interface EcoFlowBattery {
  type: 'main' | 'extra';

  batteryPercent: number | null;
  healthPercent: number | null;
  cycles: number | null;
  temperature: number | null;

  voltage: number | null;
  current: number | null;

  designCapacity: number | null;
  fullCapacity: number | null;
  remainingCapacity: number | null;

  inputWatts: number | null;
  outputWatts: number | null;
}

export interface EcoFlowPower {
  watts: number | null;
  voltage: number | null;
  current: number | null;
  frequency: number | null;
}

export interface EcoFlowIntegrationData {
  model: string;

  online: boolean | null;
  status: EcoFlowStatus;

  batteryPercent: number | null;
  remainingMinutes: number | null;

  inputWatts: number | null;
  outputWatts: number | null;

  acEnabled: boolean | null;
  dcEnabled: boolean | null;
  acConnected: boolean | null;

  acInput: EcoFlowPower;
  acOutput: EcoFlowPower;

  solarInputWatts: number | null;

  maxChargePercent: number | null;
  minDischargePercent: number | null;

  batteries: EcoFlowBattery[];

  source: 'live' | 'cached';

  lastSyncAt: string | null;
  lastError: string | null;
}


/* Normalization helpers */

function getNumber(
  data: EcoFlowQuota,
  key: string,
  divisor = 1,
): number | null {
  const value = data[key];

  return typeof value === 'number' &&
    Number.isFinite(value)
    ? value / divisor
    : null;
}

function getPercentage(
  data: EcoFlowQuota,
  key: string,
): number | null {
  const value = getNumber(data, key);

  return value !== null &&
    value >= 0 &&
    value <= 100
    ? value
    : null;
}

function getBoolean(
  data: EcoFlowQuota,
  key: string,
): boolean | null {
  const value = data[key];

  if (value === 1 || value === true) {
    return true;
  }

  if (value === 0 || value === false) {
    return false;
  }

  return null;
}


/* Battery mapping */
function getTotalBatteryPercent(
  data: EcoFlowQuota,
): number | null {
  return (
    getPercentage(data, 'bms_emsStatus.f32LcdShowSoc') ??
    getPercentage(data, 'bms_emsStatus.lcdShowSoc') ??
    getPercentage(data, 'pd.soc')
  );
}

function getBattery(
  data: EcoFlowQuota,
  prefix: string,
  type: EcoFlowBattery['type'],
): EcoFlowBattery {
  return {
    type,

    batteryPercent:
      getPercentage(data, `${prefix}.f32ShowSoc`) ??
      getPercentage(data, `${prefix}.soc`),

    healthPercent: getPercentage(
      data, `${prefix}.soh`,
    ),

    cycles: getNumber(
      data, `${prefix}.cycles`,
    ),

    temperature: getNumber(
      data, `${prefix}.temp`,
    ),

    voltage: getNumber(
      data, `${prefix}.vol`, 1000,
    ),

    current: getNumber(
      data, `${prefix}.amp`, 1000,
    ),

    designCapacity: getNumber(
      data, `${prefix}.designCap`, 1000,
    ),

    fullCapacity: getNumber(
      data, `${prefix}.fullCap`, 1000,
    ),

    remainingCapacity: getNumber(
      data, `${prefix}.remainCap`, 1000,
    ),

    inputWatts: getNumber(
      data, `${prefix}.inputWatts`,
    ),

    outputWatts: getNumber(
      data, `${prefix}.outputWatts`,
    ),
  };
}

function hasExtraBattery(
  data: EcoFlowQuota,
): boolean {
  const kits = data['bms_kitInfo.watts'];

  if (!Array.isArray(kits)) {
    return false;
  }

  return kits.some(kit => {
    if (
      !kit ||
      typeof kit !== 'object'
    ) {
      return false;
    }

    return (
      kit.avaFlag === 1 &&
      typeof kit.sn === 'string' &&
      kit.sn.trim().length > 0
    );
  });
}

function getBatteries(
  data: EcoFlowQuota,
): EcoFlowBattery[] {
  const batteries: EcoFlowBattery[] = [];

  if (
    getPercentage(
      data,
      'bms_bmsStatus.soc',
    ) !== null
  ) {
    batteries.push(
      getBattery(
        data,
        'bms_bmsStatus',
        'main',
      ),
    );
  }

  if (
    hasExtraBattery(data) &&
    getPercentage(
      data,
      'bms_slave.soc',
    ) !== null
  ) {
    batteries.push(
      getBattery(
        data,
        'bms_slave',
        'extra',
      ),
    );
  }

  return batteries;
}


/* Power status */

function getStatus(
  batteries: EcoFlowBattery[],
): EcoFlowStatus {
  if (!batteries.length) {
    return 'unknown';
  }

  let netPower = 0;

  for (const battery of batteries) {
    const {
      inputWatts,
      outputWatts,
    } = battery;

    if (
      inputWatts === null ||
      outputWatts === null
    ) {
      return 'unknown';
    }

    netPower += inputWatts - outputWatts;
  }

  if (netPower > POWER_THRESHOLD_WATTS) {
    return 'charging';
  }

  if (netPower < -POWER_THRESHOLD_WATTS) {
    return 'discharging';
  }

  return 'idle';
}

function getRemainingMinutes(
  data: EcoFlowQuota,
  status: EcoFlowStatus,
): number | null {
  if (
    status !== 'charging' &&
    status !== 'discharging'
  ) {
    return null;
  }

  const key = status === 'charging'
    ? 'bms_emsStatus.chgRemainTime'
    : 'bms_emsStatus.dsgRemainTime';

  const minutes = getNumber(data, key);

  return minutes !== null && minutes > 0
    ? minutes
    : null;
}

function getAcPower(
  data: EcoFlowQuota,
  direction: 'input' | 'output',
): EcoFlowPower {
  const prefix = direction === 'input'
    ? 'inv.acIn'
    : 'inv.invOut';

  return {
    watts: getNumber(
      data, `inv.${direction}Watts`,
    ),

    voltage: getNumber(
      data, `${prefix}Vol`, 1000,
    ),

    current: getNumber(
      data, `${prefix}Amp`, 1000,
    ),

    frequency: getNumber(
      data, `${prefix}Freq`,
    ),
  };
}


/* Integration data mapping */

function mapEcoFlowData(
  data: EcoFlowQuota,
  model: string,
): EcoFlowIntegrationData {
  const batteries = getBatteries(data);
  const status = getStatus(batteries);

  return {
    model,

    online: true,
    status,

    batteryPercent: getTotalBatteryPercent(data),

    remainingMinutes: getRemainingMinutes(
      data,
      status,
    ),

    inputWatts: getNumber(
      data, 'pd.wattsInSum',
    ),

    outputWatts: getNumber(
      data, 'pd.wattsOutSum',
    ),

    acEnabled: getBoolean(
      data, 'pd.acEnabled',
    ),

    dcEnabled: getBoolean(
      data, 'pd.dcOutState',
    ),

    acConnected: getBoolean(
      data, 'bms_emsStatus.chgLinePlug',
    ),

    acInput: getAcPower(data, 'input'),
    acOutput: getAcPower(data, 'output'),

    solarInputWatts: getNumber(
      data, 'pd.chgSunPower',
    ),

    maxChargePercent: getPercentage(
      data, 'bms_emsStatus.maxChargeSoc',
    ),

    minDischargePercent: getPercentage(
      data, 'bms_emsStatus.minDsgSoc',
    ),

    batteries,

    source: 'live',

    lastSyncAt: new Date().toISOString(),
    lastError: null,
  };
}


/* Cache */

let cache: EcoFlowIntegrationData | null = null;

let lastAttemptAt = 0;
let lastError: string | null = null;

let pendingRequest:
  Promise<EcoFlowIntegrationData> | null = null;

let cachedSerialNumber: string | null = null;


/* Data fetching */

async function fetchEcoFlowData(
  sn: string,
): Promise<EcoFlowIntegrationData> {
  let online: boolean | null = null;

  try {
    const devices = await getEcoFlowDevices();

    const device = devices.find(
      item => item.sn === sn,
    );

    if (!device) {
      throw new Error('EcoFlow device not found');
    }

    online =
      device.online === 1
        ? true
        : device.online === 0
          ? false
          : null;

    if (online !== true) {
      throw new Error(
        online === false
          ? 'EcoFlow device is offline'
          : 'EcoFlow device availability is unknown',
      );
    }

    const quota = await getEcoFlowQuota(sn);

    if (getTotalBatteryPercent(quota) === null) {
      throw new Error('Invalid EcoFlow telemetry');
    }

    cache = mapEcoFlowData(
      quota,
      device.deviceName || 'EcoFlow DELTA 2',
    );

    lastError = null;

    return cache;

  } catch (error) {
    lastError = error instanceof Error
      ? error.message
      : 'Unknown EcoFlow API error';

    if (!cache) {
      throw new Error(lastError);
    }

    cache = {
      ...cache,

      online,
      status: 'unknown',
      remainingMinutes: null,

      source: 'cached',
      lastError,
    };

    return cache;
  }
}


/* Public integration interface */

export async function getEcoFlowIntegrationData(
  _integrationId: string,
): Promise<EcoFlowIntegrationData> {
  const sn = process.env.ECOFLOW_SN?.trim();

  if (!sn) {
    throw new Error('Missing ECOFLOW_SN');
  }

  if (pendingRequest) {
    return pendingRequest;
  }

  if (cachedSerialNumber !== sn) {
    cache = null;
    lastError = null;
    lastAttemptAt = 0;

    cachedSerialNumber = sn;
  }

  const ttl = lastError
    ? ERROR_CACHE_TTL_MS
    : CACHE_TTL_MS;

  const cacheValid =
    Date.now() - lastAttemptAt < ttl;

  if (cacheValid) {
    if (cache) {
      return {
        ...cache,
        source: 'cached',
      };
    }

    if (lastError) {
      throw new Error(lastError);
    }
  }

  pendingRequest = fetchEcoFlowData(sn)
    .finally(() => {
      lastAttemptAt = Date.now();
      pendingRequest = null;
    });

  return pendingRequest;
}
