'use client';

import { useState } from 'react';
import LineChart from '@/features/system/components/LineChart';
import { useUptime } from '@/features/system/queries/system';
import type { OutsideMonitor, UptimeComponent, UptimeDayState, UptimeSummary } from '@/features/system/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './UptimeStatus.module.css';

const STATUS_TEXT: Record<UptimeSummary['status'], string> = {
  operational: 'All systems operational',
  degraded: 'Some parts are slow or failing',
  outage: 'Outage: the site or its database is down',
  unknown: 'Starting up: the first checks run within a minute of the app starting',
};

const CURRENT_TEXT: Record<UptimeComponent['current'], string> = {
  up: 'Working',
  slow: 'Slow',
  down: 'Down',
  unknown: 'Not checked yet',
  off: 'Not set up here',
};

const DAY_TEXT: Record<UptimeDayState, string> = { ok: 'No problems', minor: 'Short problems', major: 'Outage', none: 'No data' };

const percent = (v: number | null) => (v == null ? '—' : v >= 99.995 ? '100%' : `${v.toFixed(2)}%`);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const dayLabel = (day: string) => new Date(`${day}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const lasted = (s: number) => (s < 90 ? `${s} s` : s < 90 * 60 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const ago = (iso: string | null) => {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 90 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
};

type Day = { day: string; state: UptimeDayState; downMinutes: number; checks?: number; avgMs?: number | null };

// The 90-day bar: one tick per India-calendar day, coloured by how that day went. Hover (or tap) a
// tick to read the day under the bar; phones show the last 30 days.
function DayBar({ days, label }: { days: Day[]; label: string }) {
  const [picked, setPicked] = useState<Day | null>(null);
  const shown = picked ?? days[days.length - 1];
  return (
    <div className={styles.barWrap}>
      <ol className={styles.bar} aria-label={`${label}: the last 90 days`} onMouseLeave={() => setPicked(null)}>
        {days.map((d) => (
          <li
            key={d.day}
            className={cx(styles.tick, styles[`tick_${d.state}`], picked?.day === d.day && styles.tickPicked)}
            title={`${dayLabel(d.day)}: ${DAY_TEXT[d.state]}${d.downMinutes ? `, ${d.downMinutes} min down` : ''}`}
            onMouseEnter={() => setPicked(d)}
            onClick={() => setPicked(d)}
          >
            <span className="sr-only">{`${dayLabel(d.day)}: ${DAY_TEXT[d.state]}${d.downMinutes ? `, ${d.downMinutes} minutes down` : ''}`}</span>
          </li>
        ))}
      </ol>
      <div className={styles.barFoot} aria-hidden="true">
        <span className={styles.wideOnly}>90 days ago</span>
        <span className={styles.phoneOnly}>30 days ago</span>
        <span className={styles.dayNote}>
          {`${picked ? dayLabel(shown.day) : 'Today'}: ${DAY_TEXT[shown.state]}${shown.downMinutes ? ` · ${shown.downMinutes} min down` : ''}${shown.avgMs ? ` · avg ${shown.avgMs} ms` : ''}`}
        </span>
        <span>Today</span>
      </div>
    </div>
  );
}

function Row({ name, current, currentText, uptime, days, note }: { name: string; current: string; currentText: string; uptime: number | null; days: Day[]; note?: string | null }) {
  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <span className={styles.name}>
          <span className={cx(styles.dot, styles[`dot_${current}`])} aria-hidden="true" />
          {name}
        </span>
        <span className={cx(styles.current, styles[`current_${current}`])}>{currentText}</span>
        <span className={styles.uptime} title="Uptime over the last 90 days (since monitoring began)">
          {percent(uptime)}
        </span>
      </div>
      {note && <p className={styles.note}>{note}</p>}
      <DayBar days={days} label={name} />
    </li>
  );
}

function Outside({ monitors }: { monitors: OutsideMonitor[] }) {
  return (
    <>
      {monitors.map((m) => (
        <Row
          key={m.url}
          name={`From outside: ${m.name}`}
          current={m.status === 'paused' ? 'off' : m.status === 'unknown' ? 'unknown' : m.status}
          currentText={m.status === 'up' ? 'Working' : m.status === 'down' ? 'Down' : m.status === 'paused' ? 'Paused' : 'Not checked yet'}
          uptime={m.uptime.d90}
          days={m.days}
          note={m.avgMs ? `UptimeRobot, every 5 minutes from outside · average response ${m.avgMs} ms` : 'UptimeRobot, every 5 minutes from outside'}
        />
      ))}
    </>
  );
}

function Status({ u }: { u: UptimeSummary }) {
  const [range, setRange] = useState<'day' | 'week'>('day');
  const website = u.components.find((c) => c.key === 'website');
  return (
    <div className={styles.status}>
      <p className={cx(styles.banner, styles[`banner_${u.status}`])} role="status">
        <span className={cx(styles.bannerDot, styles[`dot_${u.status === 'operational' ? 'up' : u.status === 'unknown' ? 'unknown' : u.status === 'degraded' ? 'slow' : 'down'}`])} aria-hidden="true" />
        <span className={styles.bannerText}>{STATUS_TEXT[u.status]}</span>
        <span className={styles.bannerMeta}>{`Website checked ${ago(website?.lastCheckedAt ?? null)}`}</span>
      </p>

      <ul className={styles.rows}>
        {u.components.map((c) => (
          <Row
            key={c.key}
            name={c.name}
            current={c.current}
            currentText={c.current === 'up' && c.lastMs != null ? `Working · ${c.lastMs} ms` : CURRENT_TEXT[c.current]}
            uptime={c.uptime.d90}
            days={c.days}
            note={c.current === 'down' && c.detail ? c.detail : c.current === 'off' ? 'Its keys aren’t set on this server, so it isn’t checked.' : null}
          />
        ))}
        {u.outside.configured && !u.outside.error && <Outside monitors={u.outside.monitors} />}
      </ul>

      {!u.outside.configured && (
        <p className={styles.hint}>
          {'These checks run inside the app, so they can’t see the whole server going down while it’s down. Add a free UptimeRobot monitor and set UPTIMEROBOT_API_KEY on the server to see the site from outside too (the Help article for this page explains how).'}
        </p>
      )}
      {u.outside.error && <p className={styles.hint}>{u.outside.error}</p>}

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="uptime-numbers">
          <h3 id="uptime-numbers" className={styles.cardTitle}>
            Uptime
          </h3>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col">24 h</th>
                <th scope="col">7 days</th>
                <th scope="col">30 days</th>
                <th scope="col">90 days</th>
              </tr>
            </thead>
            <tbody>
              {u.components
                .filter((c) => c.current !== 'off')
                .map((c) => (
                  <tr key={c.key}>
                    <th scope="row">{c.name}</th>
                    <td>{percent(c.uptime.d1)}</td>
                    <td>{percent(c.uptime.d7)}</td>
                    <td>{percent(c.uptime.d30)}</td>
                    <td>{percent(c.uptime.d90)}</td>
                  </tr>
                ))}
              {u.outside.monitors.map((m) => (
                <tr key={m.url}>
                  <th scope="row">{`Outside: ${m.name}`}</th>
                  <td>{percent(m.uptime.d1)}</td>
                  <td>{percent(m.uptime.d7)}</td>
                  <td>{percent(m.uptime.d30)}</td>
                  <td>{percent(m.uptime.d90)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={styles.card} aria-labelledby="uptime-response">
          <div className={styles.cardHead}>
            <h3 id="uptime-response" className={styles.cardTitle}>
              Website response time
            </h3>
            <div className={styles.toggle} role="group" aria-label="Period">
              {(['day', 'week'] as const).map((r) => (
                <button key={r} type="button" aria-pressed={range === r} className={cx(styles.toggleButton, range === r && styles.toggleOn)} onClick={() => setRange(r)}>
                  {r === 'day' ? '24 hours' : '7 days'}
                </button>
              ))}
            </div>
          </div>
          <LineChart
            title={range === 'day' ? 'Average per 10 minutes' : 'Average per hour'}
            lines={[{ label: 'Response', series: range === 'day' ? u.responseTime.day : u.responseTime.week, tone: 'primary' }]}
            format={(v) => `${Math.round(v)} ms`}
            threshold={3000}
          />
        </section>
      </div>

      <section className={styles.card} aria-labelledby="uptime-incidents">
        <h3 id="uptime-incidents" className={styles.cardTitle}>
          Incidents (last 90 days)
        </h3>
        {u.incidents.length ? (
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Part</th>
                <th scope="col">Started</th>
                <th scope="col">Lasted</th>
                <th scope="col">What happened</th>
              </tr>
            </thead>
            <tbody>
              {u.incidents.map((x) => (
                <tr key={x.id} className={cx(!x.endedAt && styles.ongoing)}>
                  <th scope="row">{x.name}</th>
                  <td>{when(x.startedAt)}</td>
                  <td>{x.endedAt ? lasted(x.seconds) : `Ongoing (${lasted(x.seconds)})`}</td>
                  <td>{x.cause}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={styles.empty}>No incidents. Every time the site itself was down (deploys and restarts too) is listed here; the other parts need two failed checks in a row.</p>
        )}
        {u.restarts.length > 0 && (
          <p className={styles.restarts}>
            {`The app started again ${u.restarts.length} time${u.restarts.length === 1 ? '' : 's'} in the last 14 days (deploys and restarts). Latest: ${u.restarts.slice(0, 5).map(when).join(', ')}.`}
          </p>
        )}
      </section>
    </div>
  );
}

// The status section of the Server page: like the status pages of well-known apps, from the uptime
// monitor (src/server/uptime.ts) and, when set up, UptimeRobot's outside view.
export default function UptimeStatus() {
  const uptime = useUptime();
  return <QueryState queries={[uptime]}>{(u) => <Status u={u} />}</QueryState>;
}
