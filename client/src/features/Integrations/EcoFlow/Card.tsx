
import {
  ArrowDownLeft,
  ArrowUpRight,
  Battery,
  BatteryCharging,
  Plug,
  PlugZap,
} from 'lucide-react';

import type {
  EcoFlowIntegration,
} from '../../../entities/Integration/types';

import {
  formatValue,
  formatDuration,
  formatUpdatedAt,
  getBatteryColor,
  getStatusLabel,
} from './helpers';

import styles from './Card.module.css';

type Props = {
  integration: EcoFlowIntegration;
};

export default function EcoFlowCard({
  integration,
}: Props) {
  const {
    model,
    online,
    status,
    batteryPercent,
    remainingMinutes,
    inputWatts,
    outputWatts,
    acConnected,
    batteries,
    lastSyncAt,
    availability,
  } = integration;

  const batteryColor = getBatteryColor(batteryPercent);
  const statusLabel = getStatusLabel(integration);

  const ready =
    online === true &&
    availability === 'ready';

  const charging =
    ready && status === 'charging';

  const BatteryIcon = charging
    ? BatteryCharging
    : Battery;

  const AcIcon = acConnected === true
    ? PlugZap
    : Plug;

  const progress = Math.min(
    100,
    Math.max(0, batteryPercent ?? 0),
  );

  const connectionClass =
    online === false
      ? styles.connectionOffline
      : ready
        ? styles.connectionOnline
        : styles.connectionUnknown;

  const acLabel = acConnected === null
    ? 'AC unknown'
    : acConnected
      ? 'AC connected'
      : 'AC off';

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <BatteryIcon
          size={16}
          color={batteryColor}
        />

        <h3 className={styles.title}>
          {model}
        </h3>

        <span
          className={`${styles.connection} ${connectionClass}`}
          title={statusLabel}
          aria-label={statusLabel}
        />
      </header>

      <div className={styles.main}>
        <div className={styles.batteryRing}>
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
          >
            <circle
              className={styles.ringTrack}
              cx="32"
              cy="32"
              r="27"
            />

            <circle
              className={styles.ringProgress}
              cx="32"
              cy="32"
              r="27"
              pathLength="100"
              stroke={batteryColor}
              strokeDasharray="100"
              strokeDashoffset={100 - progress}
              transform="rotate(-90 32 32)"
            />
          </svg>

          <div className={styles.ringContent}>
            <strong>
              {formatValue(batteryPercent, '%')}
            </strong>

            <span>{statusLabel}</span>
          </div>
        </div>

        <div className={styles.metrics}>
          <div className={styles.metric}>
            <ArrowDownLeft
              size={13}
              className={styles.inputIcon}
            />

            <span>Input</span>

            <strong>
              {formatValue(inputWatts, ' W')}
            </strong>
          </div>

          <div className={styles.metric}>
            <ArrowUpRight size={13} />

            <span>Output</span>

            <strong>
              {formatValue(outputWatts, ' W')}
            </strong>
          </div>

          <div className={styles.details}>
            <div
              className={styles.acStatus}
              title={acLabel}
            >
              <AcIcon
                size={12}
                color={
                  ready && acConnected === true
                    ? '#49a594'
                    : undefined
                }
              />

              <span>{acLabel}</span>
            </div>

            {ready && remainingMinutes !== null && (
              <strong
                className={styles.remaining}
                title={
                  charging
                    ? 'Time to full'
                    : 'Remaining time'
                }
              >
                {formatDuration(remainingMinutes)}
              </strong>
            )}
          </div>
        </div>
      </div>

      <div className={styles.batteries}>
        {batteries.map(battery => (
          <div
            key={battery.type}
            className={styles.battery}
          >
            <span className={styles.batteryLabel}>
              {battery.type === 'main'
                ? 'Main'
                : 'Extra'}
            </span>

            <div className={styles.batteryTrack}>
              <div
                className={styles.batteryFill}
                style={{
                  width: `${battery.batteryPercent ?? 0}%`,
                  backgroundColor: getBatteryColor(
                    battery.batteryPercent,
                  ),
                }}
              />
            </div>

            <strong>
              {formatValue(
                battery.batteryPercent,
                '%',
              )}
            </strong>
          </div>
        ))}
      </div>

      <footer className={styles.meta}>
        <span>EcoFlow</span>
        <span>•</span>
        <span>
          Last sync {formatUpdatedAt(lastSyncAt)}
        </span>
      </footer>
    </article>
  );
}
