'use client';

import { useState } from 'react';
import LineChart from '@/features/system/components/LineChart';
import UptimeStatus from '@/features/system/components/UptimeStatus';
import { useServerBilling, useServerHealth, useServerHistory } from '@/features/system/queries/system';
import type { HistoryRange, ServerBilling, ServerHealth } from '@/features/system/types';
import cx from '@/shared/lib/cx';
import { formatDateTime } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import styles from './ServerView.module.css';

const GB = 1024 ** 3;
const size = (bytes: number) => (bytes >= GB ? `${(bytes / GB).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`);
const rate = (bytes: number) => (bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB/s` : `${Math.round(bytes / 1024)} KB/s`);
const pct = (used: number, total: number) => (total ? Math.round((used / total) * 100) : 0);
const ago = (iso: string, now: number) => {
  const h = (now - Date.parse(iso)) / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min ago` : h < 48 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`;
};
const duration = (seconds: number) => {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return d ? `${d} day${d === 1 ? '' : 's'} ${h} h` : `${h} h ${Math.floor((seconds % 3600) / 60)} min`;
};
const tone = (percent: number) => (percent >= 90 ? 'danger' : percent >= 80 ? 'warn' : 'ok');

// One gauge: a big number, a bar, and what it means.
function Gauge({ label, percent, detail }: { label: string; percent: number; detail: string }) {
  const t = tone(percent);
  return (
    <div className={styles.gauge}>
      <span className={styles.gaugeLabel}>{label}</span>
      <span className={cx(styles.gaugeValue, styles[t])}>{`${percent}%`}</span>
      <span className={styles.track}>
        <span className={cx(styles.fill, styles[`fill_${t}`])} style={{ transform: `scaleX(${Math.min(percent, 100) / 100})` }} />
      </span>
      <span className={styles.gaugeDetail}>{detail}</span>
    </div>
  );
}

function Live({ h }: { h: ServerHealth }) {
  const memUsed = h.memory.totalBytes - h.memory.availableBytes;
  const diskUsed = h.disk.totalBytes - h.disk.freeBytes;
  const swapUsed = h.swap.totalBytes - h.swap.freeBytes;
  const cpuNow = Math.round((h.load[0] / h.host.cpus) * 100);
  // Timed from the server's reading, not the render.
  const now = Date.parse(h.checkedAt);
  const certDays = h.certificate.expiresAt ? Math.floor((Date.parse(h.certificate.expiresAt) - now) / 86_400_000) : null;
  return (
    <>
      {h.warnings.length ? (
        <ul className={styles.warnings}>
          {h.warnings.map((w) => (
            <li key={w.message} className={cx(styles.warning, styles[`warning_${w.level}`])}>
              {w.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.allGood}>Everything looks healthy.</p>
      )}

      <div className={styles.gauges}>
        <Gauge label="Memory" percent={pct(memUsed, h.memory.totalBytes)} detail={`${size(memUsed)} of ${size(h.memory.totalBytes)} used · ${size(h.memory.availableBytes)} free`} />
        <Gauge
          label="CPU (last minute)"
          percent={Math.min(cpuNow, 100)}
          detail={`Load ${h.load.join(' · ')} (1, 5, 15 min) on ${h.host.cpus} CPU${h.host.cpus === 1 ? '' : 's'}`}
        />
        <Gauge label="Disk" percent={pct(diskUsed, h.disk.totalBytes)} detail={`${size(diskUsed)} of ${size(h.disk.totalBytes)} used · ${size(h.disk.freeBytes)} free`} />
        <Gauge
          label="Swap (overflow memory)"
          percent={pct(swapUsed, h.swap.totalBytes)}
          detail={h.swap.totalBytes ? `${size(swapUsed)} of ${size(h.swap.totalBytes)} used` : 'No swap set up'}
        />
      </div>

      <div className={styles.facts}>
        <section className={styles.fact}>
          <h3 className={styles.factTitle}>The app</h3>
          <dl className={styles.list}>
            <dt>Memory it uses</dt>
            <dd>{size(h.app.memoryBytes)}</dd>
            <dt>Running since</dt>
            <dd>{`${duration(h.app.uptimeSeconds)} (last restart or deploy)`}</dd>
            <dt>Database</dt>
            <dd>{h.app.databaseBytes == null ? '—' : size(h.app.databaseBytes)}</dd>
            <dt>Requests, last hour</dt>
            <dd>{h.traffic.requestsLastHour.toLocaleString('en-IN')}</dd>
            <dt>Server errors, last 24 h</dt>
            <dd className={h.traffic.errorsLast24h ? styles.warn : undefined}>{h.traffic.errorsLast24h}</dd>
          </dl>
        </section>
        <section className={styles.fact}>
          <h3 className={styles.factTitle}>Safety</h3>
          <dl className={styles.list}>
            <dt>Last nightly backup</dt>
            <dd>{h.backup.lastAt ? `${ago(h.backup.lastAt, now)} (${h.backup.count} kept)` : 'None found'}</dd>
            <dt>Copied off the server</dt>
            <dd className={h.backup.offsite === false ? styles.danger : undefined}>{h.backup.offsite == null ? '—' : h.backup.offsite ? 'Yes, to Bunny Storage' : 'No: check the backup'}</dd>
            <dt>HTTPS certificate</dt>
            <dd className={certDays != null && certDays < 14 ? styles.danger : undefined}>{certDays == null ? '—' : `Renews by itself · ${certDays} days left`}</dd>
          </dl>
        </section>
        <section className={styles.fact}>
          <h3 className={styles.factTitle}>The machine</h3>
          <dl className={styles.list}>
            <dt>Up for</dt>
            <dd>{`${duration(h.host.uptimeSeconds)} (since the last reboot)`}</dd>
            <dt>Linux kernel</dt>
            <dd>{h.host.kernel}</dd>
            <dt>Node.js</dt>
            <dd>{h.host.node}</dd>
          </dl>
        </section>
      </div>
      <p className={styles.checked}>{`Checked ${formatDateTime(h.checkedAt)} · refreshes every 15 seconds`}</p>
    </>
  );
}

const RANGES: [HistoryRange, string][] = [
  ['1h', '1 hour'],
  ['6h', '6 hours'],
  ['24h', '24 hours'],
  ['7d', '7 days'],
];

// DigitalOcean's own recorded graphs (its monitoring agent), for trends over time.
function History() {
  const [range, setRange] = useState<HistoryRange>('24h');
  const query = useServerHistory(range);
  return (
    <section className={styles.history} aria-labelledby="history">
      <div className={styles.historyHead}>
        <h2 id="history" className={styles.sectionTitle}>
          History from DigitalOcean
        </h2>
        <div className={styles.ranges} role="group" aria-label="Period">
          {RANGES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={range === value} className={cx(styles.range, range === value && styles.rangeOn)} onClick={() => setRange(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <QueryState queries={[query]}>
        {(history) =>
          !history.configured ? (
            <div className={styles.setup}>
              <p>
                <strong>Not connected yet.</strong>
                {' To show DigitalOcean’s graphs here, create a read-only API token (DigitalOcean → API → Tokens → Generate New Token, with '}
                <em>Read</em>
                {' access, or the custom scope '}
                <em>monitoring: read</em>
                {'), then add it to the server’s settings as '}
                <code>DIGITALOCEAN_TOKEN</code>
                {' and restart the app.'}
              </p>
            </div>
          ) : history.error ? (
            <p className={styles.historyError}>{history.error}</p>
          ) : (
            <div className={styles.charts}>
              <LineChart title="Memory used" lines={[{ label: 'Memory', series: history.memory, tone: 'primary' }]} format={(v) => `${Math.round(v)}%`} max={100} threshold={90} />
              <LineChart title="CPU used" lines={[{ label: 'CPU', series: history.cpu, tone: 'primary' }]} format={(v) => `${Math.round(v)}%`} max={100} threshold={90} />
              <LineChart
                title="Network (public)"
                lines={[
                  { label: 'In', series: history.inbound, tone: 'primary' },
                  { label: 'Out', series: history.outbound, tone: 'secondary' },
                ]}
                format={rate}
              />
              <LineChart title="Disk used" lines={[{ label: 'Disk', series: history.disk, tone: 'primary' }]} format={(v) => `${Math.round(v)}%`} max={100} threshold={90} />
            </div>
          )
        }
      </QueryState>
    </section>
  );
}

const usd = (n: number | null) => (n == null ? '—' : `$${n.toFixed(2)}`);
const ram = (mb: number) => (mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`);
const monthLabel = (period: string) => new Date(`${period}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

// The droplet's plan and DigitalOcean's bill (in US dollars, as DigitalOcean bills).
function Billing({ b }: { b: ServerBilling }) {
  if (!b.configured) return <p className={styles.setup}>Add the DigitalOcean API token (see History below) to see the plan and bill here.</p>;
  if (b.error) return <p className={styles.historyError}>{b.error}</p>;
  const d = b.droplet;
  const next = b.upgrades[0];
  return (
    <div className={styles.billing}>
      <section className={styles.fact}>
        <h3 className={styles.factTitle}>Your plan</h3>
        {d && (
          <>
            <p className={styles.bigLine}>{`${usd(d.priceMonthly)} / month`}</p>
            <p className={styles.smallLine}>{`${d.vcpus} CPU · ${ram(d.memoryMb)} memory · ${d.diskGb} GB disk · ${d.region}`}</p>
            <p className={styles.smallLine}>{d.backups ? 'DigitalOcean backups: on' : 'DigitalOcean backups: off (your nightly backups go to Bunny)'}</p>
          </>
        )}
      </section>
      <section className={styles.fact}>
        <h3 className={styles.factTitle}>This month so far</h3>
        <p className={styles.bigLine}>{usd(b.monthToDate)}</p>
        <p className={styles.smallLine}>{b.balanceDue ? `Due now: ${usd(b.balanceDue)}` : 'Nothing due right now'}. Add the month’s invoice to Expenses when it arrives.</p>
      </section>
      <section className={styles.fact}>
        <h3 className={styles.factTitle}>Past invoices</h3>
        {b.invoices.length ? (
          <dl className={styles.list}>
            {b.invoices.map((i) => (
              <div key={i.period} className={styles.row}>
                <dt>{monthLabel(i.period)}</dt>
                <dd>{usd(i.amount)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className={styles.smallLine}>No invoices yet.</p>
        )}
      </section>
      {next && d && (
        <section className={cx(styles.fact, styles.upgrade)}>
          <h3 className={styles.factTitle}>More memory, if you need it</h3>
          <ul className={styles.plans}>
            {b.upgrades.map((u) => (
              <li key={u.slug}>
                <strong>{`${ram(u.memoryMb)} · ${u.vcpus} CPU`}</strong>
                {` · ${u.diskGb} GB disk · ${usd(u.priceMonthly)}/month (+${usd(u.priceMonthly - d.priceMonthly)})`}
              </li>
            ))}
          </ul>
          <p className={styles.smallLine}>Resized from DigitalOcean → Droplets → Resize (a minute or two offline). The 2 GB plan is the one to take before a big live test.</p>
        </section>
      )}
    </div>
  );
}

// Admin page: uptime and incidents (a status page for the platform's parts), the VPS's health, live
// from the machine, its plan and bill, and DigitalOcean's history graphs.
export default function ServerView() {
  const health = useServerHealth();
  const billing = useServerBilling();
  return (
    <div className={styles.page}>
      <section aria-labelledby="status">
        <h2 id="status" className={styles.sectionTitle}>
          Status and uptime
        </h2>
        <UptimeStatus />
      </section>
      <section aria-labelledby="live">
        <h2 id="live" className={styles.sectionTitle}>
          Right now
        </h2>
        <QueryState queries={[health]}>{(h) => <Live h={h} />}</QueryState>
      </section>
      <section aria-labelledby="billing">
        <h2 id="billing" className={styles.sectionTitle}>
          Plan and billing
        </h2>
        <QueryState queries={[billing]}>{(b) => <Billing b={b} />}</QueryState>
      </section>
      <History />
    </div>
  );
}
