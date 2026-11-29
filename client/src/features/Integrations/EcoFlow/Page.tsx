
import {
  Battery,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
} from 'lucide-react';

import type {
  EcoFlowIntegration,
  EcoFlowPower,
} from '../../../entities/Integration/types';

import {
  formatValue,
  formatDuration,
  formatBoolean,
  formatUpdatedAt,
  getBatteryColor,
  getStatusLabel,
} from './helpers';

import styles from './Page.module.css';

type Props = {
  integration: EcoFlowIntegration;
};

type InfoRowProps = {
  label: string;
  value: string;
};

function InfoRow({
  label,
  value,
}: InfoRowProps) {
  return (
    <div className={styles.infoRow}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function PowerCard({
  title,
  power,
}: {
  title: string;
  power: EcoFlowPower;
}) {
  return (
    <article className={styles.panel}>
      <h3>{title}</h3>

      <InfoRow
        label="Power"
        value={formatValue(power.watts, ' W')}
      />

      <InfoRow
        label="Voltage"
        value={formatValue(power.voltage, ' V', 2)}
      />

      <InfoRow
        label="Current"
        value={formatValue(power.current, ' A', 3)}
      />

      <InfoRow
        label="Frequency"
        value={formatValue(power.frequency, ' Hz')}
      />
    </article>
  );
}

export default function EcoFlowPage({
  integration,
}: Props) {
  const {
    model,
    batteryPercent,
    inputWatts,
    outputWatts,
    remainingMinutes,
    acInput,
    acOutput,
    acConnected,
    acEnabled,
    dcEnabled,
    solarInputWatts,
    batteries,
    maxChargePercent,
    minDischargePercent,
    lastSyncAt,
    lastError,
  } = integration;

  const metrics = [
    {
      label: 'Battery',
      value: formatValue(batteryPercent, '%'),
      icon: Battery,
    },
    {
      label: 'Input power',
      value: formatValue(inputWatts, ' W'),
      icon: ArrowDownLeft,
    },
    {
      label: 'Output power',
      value: formatValue(outputWatts, ' W'),
      icon: ArrowUpRight,
    },
    {
      label: integration.status === 'charging'
        ? 'Time to full'
        : 'Remaining time',

      value: formatDuration(remainingMinutes),
      icon: Clock,
    },
  ];

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.subtitle}>
            Energy storage
          </span>

          <h1>{model}</h1>

          <span className={styles.subtitle}>
            {getStatusLabel(integration)}
          </span>
        </div>

        <div className={styles.updated}>
          <span>Last sync</span>

          <strong>
            {formatUpdatedAt(lastSyncAt)}
          </strong>
        </div>
      </header>

      {lastError && (
        <div
          className={styles.warning}
          role="status"
        >
          EcoFlow data could not be updated.
          Last known values are displayed.
          <div>{lastError}</div>
        </div>
      )}

      <div className={styles.metricsGrid}>
        {metrics.map(item => {
          const Icon = item.icon;

          return (
            <article
              key={item.label}
              className={styles.panel}
            >
              <div className={styles.metricHeader}>
                <Icon size={18} />
                <span>{item.label}</span>
              </div>

              <strong className={styles.metricValue}>
                {item.value}
              </strong>
            </article>
          );
        })}
      </div>

      <section className={styles.section}>
        <h2>Power details</h2>

        <div className={styles.detailsGrid}>
          <PowerCard
            title="AC input"
            power={acInput}
          />

          <PowerCard
            title="AC output"
            power={acOutput}
          />

          <article className={styles.panel}>
            <h3>Solar input</h3>

            <InfoRow
              label="Power"
              value={formatValue(
                solarInputWatts,
                ' W',
              )}
            />
          </article>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Batteries</h2>

        {batteries.length === 0 && (
          <p>Battery data unavailable</p>
        )}

        <div className={styles.detailsGrid}>
          {batteries.map(battery => (
            <article
              key={battery.type}
              className={styles.panel}
            >
              <h3>
                {battery.type === 'main'
                  ? 'Main battery'
                  : 'Extra battery'}
              </h3>

              <strong
                className={styles.metricValue}
                style={{
                  color: getBatteryColor(
                    battery.batteryPercent,
                  ),
                }}
              >
                {formatValue(
                  battery.batteryPercent,
                  '%',
                )}
              </strong>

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

              <InfoRow
                label="Health (SOH)"
                value={formatValue(
                  battery.healthPercent,
                  '%',
                )}
              />

              <InfoRow
                label="Cycles"
                value={formatValue(battery.cycles)}
              />

              <InfoRow
                label="Temperature"
                value={formatValue(
                  battery.temperature,
                  '°C',
                )}
              />

              <InfoRow
                label="Voltage"
                value={formatValue(
                  battery.voltage,
                  ' V',
                  2,
                )}
              />

              <InfoRow
                label="Current"
                value={formatValue(
                  battery.current,
                  ' A',
                  3,
                )}
              />

              <InfoRow
                label="Design capacity"
                value={formatValue(
                  battery.designCapacity,
                  ' Ah',
                  2,
                )}
              />

              <InfoRow
                label="Full capacity"
                value={formatValue(
                  battery.fullCapacity,
                  ' Ah',
                  2,
                )}
              />

              <InfoRow
                label="Remaining capacity"
                value={formatValue(
                  battery.remainingCapacity,
                  ' Ah',
                  2,
                )}
              />

              <InfoRow
                label="Input power"
                value={formatValue(
                  battery.inputWatts,
                  ' W',
                )}
              />

              <InfoRow
                label="Output power"
                value={formatValue(
                  battery.outputWatts,
                  ' W',
                )}
              />
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2>Device settings</h2>

        <article className={styles.panel}>
          <InfoRow
            label="AC connection"
            value={
              acConnected === null
                ? 'Unknown'
                : acConnected
                  ? 'Connected'
                  : 'Disconnected'
            }
          />

          <InfoRow
            label="AC output"
            value={formatBoolean(acEnabled)}
          />

          <InfoRow
            label="DC output"
            value={formatBoolean(dcEnabled)}
          />

          <InfoRow
            label="Charge limit"
            value={formatValue(maxChargePercent, '%')}
          />

          <InfoRow
            label="Discharge limit"
            value={formatValue(minDischargePercent, '%')}
          />
        </article>
      </section>
    </section>
  );
}
