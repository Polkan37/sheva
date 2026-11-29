
import type {
  EcoFlowIntegration,
} from '../../../entities/Integration/types';

export function formatValue(
  value: number | null,
  unit = '',
  precision = 0,
): string {
  if (value === null || !Number.isFinite(value)) {
    return '—';
  }

  return `${Number(value.toFixed(precision))}${unit}`;
}

export function formatDuration(
  minutes: number | null,
): string {
  if (
    minutes === null ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return '—';
  }

  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const remainder = total % 60;

  return hours > 0
    ? `${hours}h ${remainder}m`
    : `${remainder}m`;
}

export function formatUpdatedAt(
  value: string | null,
): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatBoolean(
  value: boolean | null,
): string {
  if (value === null) return 'Unknown';

  return value ? 'On' : 'Off';
}

export function getBatteryColor(
  percent: number | null,
): string {
  if (percent === null) return '#858b90';
  if (percent <= 15) return '#e06c75';
  if (percent <= 30) return '#e5b567';

  return '#49a594';
}

export function getStatusLabel(
  integration: EcoFlowIntegration,
): string {
  if (integration.online === false) {
    return 'Offline';
  }

  if (integration.availability === 'degraded') {
    return 'Unavailable';
  }

  if (integration.online !== true) {
    return 'Unknown';
  }

  switch (integration.status) {
    case 'charging':
      return 'Charging';

    case 'discharging':
      return 'Discharging';

    case 'idle':
      return 'Idle';

    default:
      return 'Unknown';
  }
}
