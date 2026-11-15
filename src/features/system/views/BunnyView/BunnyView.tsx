'use client';

import { useState } from 'react';
import LineChart from '@/features/system/components/LineChart';
import { useBunnyStats } from '@/features/system/queries/system';
import type { BunnyAccountStats, BunnyRange, BunnyStreamStats } from '@/features/system/types';
import cx from '@/shared/lib/cx';
import QueryState from '@/shared/ui/QueryState';
import styles from './BunnyView.module.css';

const GB = 1024 ** 3;
const size = (bytes: number) => (bytes >= 1024 * GB ? `${(bytes / (1024 * GB)).toFixed(2)} TB` : bytes >= GB ? `${(bytes / GB).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`);
const hours = (seconds: number) => (seconds >= 3600 ? `${(seconds / 3600).toFixed(1)} h` : `${Math.round(seconds / 60)} min`);
const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;
const usd = (n: number | null) => (n == null ? '—' : `$${n.toFixed(2)}`);
const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(['en-IN'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

const RANGES: [BunnyRange, string][] = [
  ['7d', '7 days'],
  ['30d', '30 days'],
  ['90d', '90 days'],
];

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      {note && <span className={styles.statNote}>{note}</span>}
    </div>
  );
}

function Stream({ s }: { s: BunnyStreamStats }) {
  if (!s.configured) return <p className={styles.setup}>Bunny Stream isn&apos;t set up on this server, so there are no video statistics.</p>;
  if (s.error) return <p className={styles.error}>{s.error}</p>;
  const perView = s.totalViews ? s.totalWatchSeconds / s.totalViews : 0;
  const topCountry = s.countries[0];
  return (
    <>
      <div className={styles.stats}>
        <Stat label="Video views" value={s.totalViews.toLocaleString('en-IN')} />
        <Stat label="Watch time" value={hours(s.totalWatchSeconds)} />
        <Stat label="Average per view" value={minutes(perView)} note="How long a student watches each time" />
        <Stat
          label="Video library"
          value={`${s.library.videos} videos`}
          note={`${s.library.hoursOfVideo.toLocaleString('en-IN')} hours · ${size(s.library.storageBytes)} stored`}
        />
      </div>
      <div className={styles.charts}>
        <LineChart daily title="Views per day" lines={[{ label: 'Views', series: s.views, tone: 'primary' }]} format={(v) => Math.round(v).toLocaleString('en-IN')} />
        <LineChart daily title="Watch time per day" lines={[{ label: 'Watch time', series: s.watchSeconds, tone: 'secondary' }]} format={hours} />
      </div>
      <div className={styles.split}>
        <section className={styles.panel} aria-labelledby="top-videos">
          <h3 id="top-videos" className={styles.panelTitle}>
            Most-watched videos
          </h3>
          <p className={styles.panelNote}>Views since each video was uploaded, as Bunny counts them.</p>
          {s.topVideos.length ? (
            <ol className={styles.rank}>
              {s.topVideos.map((v, i) => (
                <li key={v.guid} className={styles.rankRow}>
                  <span className={styles.rankNo}>{i + 1}</span>
                  <span className={styles.rankTitle}>{v.title}</span>
                  <span className={styles.rankMeta}>{minutes(v.lengthSeconds)}</span>
                  <span className={styles.rankValue}>{`${v.views.toLocaleString('en-IN')} views`}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.panelNote}>No views yet.</p>
          )}
        </section>
        <section className={styles.panel} aria-labelledby="countries">
          <h3 id="countries" className={styles.panelTitle}>
            Where students watch from
          </h3>
          <p className={styles.panelNote}>{topCountry ? `${Math.round((topCountry.views / (s.totalViews || 1)) * 100)}% of views are from ${countryName(topCountry.code)}.` : 'No views in this period.'}</p>
          <ul className={styles.rank}>
            {s.countries.map((c) => (
              <li key={c.code} className={styles.rankRow}>
                <span className={styles.rankTitle}>{countryName(c.code)}</span>
                <span className={styles.rankMeta}>{hours(c.watchSeconds)}</span>
                <span className={styles.rankValue}>{`${c.views.toLocaleString('en-IN')} views`}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Account({ a }: { a: BunnyAccountStats }) {
  if (!a.configured)
    return (
      <div className={styles.setup}>
        <strong>Not connected yet.</strong>
        {' To see your balance, this month’s bill, bandwidth and storage here, copy your account API key from bunny.net → Account settings → API key, and add it to the server’s settings as '}
        <code>BUNNY_ACCOUNT_API_KEY</code>
        {'. It isn’t the video library’s key the site already uses.'}
      </div>
    );
  if (a.error) return <p className={styles.error}>{a.error}</p>;
  const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const dayLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const totalRegion = a.regions.reduce((s, r) => s + r.bytes, 0);
  const balanceNote = a.autoRecharge.enabled
    ? `Auto-recharge on: ${usd(a.autoRecharge.amount)} when it falls under ${usd(a.autoRecharge.threshold)}`
    : a.daysLeft != null
      ? `About ${a.daysLeft} days left at ${usd(a.dailySpend ?? 0)} a day · auto-recharge off`
      : 'Auto-recharge off';
  return (
    <>
      {a.lowBalance && (
        <p className={styles.lowBalance}>
          {`Credit is low: ${usd(a.balance)} left${a.daysLeft != null ? `, about ${a.daysLeft} days at your current use` : ''}. Videos and PDFs stop when it reaches $0. `}
          <a href="https://dash.bunny.net/account/billing" target="_blank" rel="noreferrer" className={styles.inlineLink}>
            Top up on bunny.net
          </a>
          {' or turn on auto-recharge there.'}
        </p>
      )}
      <div className={styles.stats}>
        <Stat label="Balance" value={usd(a.balance)} note={balanceNote} />
        <Stat label="This month so far" value={usd(a.thisMonthCharges)} note="Add it to Expenses when the month ends" />
        <Stat label="Bandwidth" value={size(a.totalBandwidthBytes)} note={a.cacheHitRate == null ? undefined : `${a.cacheHitRate}% served from Bunny’s cache`} />
        <Stat label="File storage" value={a.storage ? size(a.storage.bytes) : '—'} note={a.storage ? `${a.storage.files.toLocaleString('en-IN')} files in ${a.storage.name}` : undefined} />
      </div>
      <LineChart daily title="Bandwidth per day" lines={[{ label: 'Bandwidth', series: a.bandwidth, tone: 'primary' }]} format={size} />
      <div className={styles.split}>
        <section className={styles.panel} aria-labelledby="bill-history">
          <h3 id="bill-history" className={styles.panelTitle}>
            Monthly bill
          </h3>
          <p className={styles.panelNote}>What each month used from your credit. Earlier months are worked out from the daily balance.</p>
          <ul className={styles.rank}>
            {a.months.map((m) => (
              <li key={m.month} className={styles.rankRow}>
                <span className={styles.rankTitle}>{monthLabel(m.month)}</span>
                <span className={styles.rankMeta}>{m.estimated ? 'worked out' : 'so far'}</span>
                <span className={styles.rankValue}>{usd(m.usage)}</span>
              </li>
            ))}
          </ul>
          {a.chargesByKind.length > 0 && (
            <>
              <h4 className={styles.subTitle}>This month by kind</h4>
              <ul className={styles.rank}>
                {a.chargesByKind.map((c) => (
                  <li key={c.label} className={styles.rankRow}>
                    <span className={styles.rankTitle}>{c.label}</span>
                    <span className={styles.rankValue}>{usd(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h4 className={styles.subTitle}>Payments (top-ups)</h4>
          {a.payments.length ? (
            <ul className={styles.rank}>
              {a.payments.map((p) => (
                <li key={`${p.day}-${p.amount}`} className={styles.rankRow}>
                  <span className={styles.rankTitle}>{dayLabel(p.day)}</span>
                  <span className={styles.rankMeta}>{p.method}</span>
                  <span className={styles.rankValue}>{usd(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.panelNote}>No payments yet.</p>
          )}
          <p className={styles.panelNote}>Each top-up is added to Expenses by itself, in rupees.</p>
        </section>
        <section className={styles.panel} aria-labelledby="regions">
          <h3 id="regions" className={styles.panelTitle}>
            Bandwidth by region
          </h3>
          <p className={styles.panelNote}>Where Bunny delivered your videos and files from, in this period.</p>
          {a.regions.length ? (
            <>
              <ul className={styles.bars}>
                {a.regions.map((r) => (
                  <li key={r.region} className={styles.barRow}>
                    <span className={styles.barLabel}>{r.region}</span>
                    <span className={styles.barTrack}>
                      <span className={styles.barFill} style={{ transform: `scaleX(${totalRegion ? r.bytes / totalRegion : 0})` }} />
                    </span>
                    <span className={styles.rankValue}>{`${size(r.bytes)} · ${Math.round((r.bytes / (totalRegion || 1)) * 100)}%`}</span>
                  </li>
                ))}
              </ul>
              <h4 className={styles.subTitle}>Busiest Bunny locations</h4>
              <ul className={styles.rank}>
                {a.locations.map((l) => (
                  <li key={l.name} className={styles.rankRow}>
                    <span className={styles.rankTitle}>{l.name}</span>
                    <span className={styles.rankValue}>{size(l.bytes)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={styles.panelNote}>No traffic in this period.</p>
          )}
        </section>
      </div>
    </>
  );
}

// Admin page: how students use the course videos (Bunny Stream) and the bunny.net account.
export default function BunnyView() {
  const [range, setRange] = useState<BunnyRange>('30d');
  const query = useBunnyStats(range);
  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <p className={styles.intro}>Numbers from bunny.net, refreshed every few minutes. Dates are in India&apos;s time.</p>
        <div className={styles.ranges} role="group" aria-label="Period">
          {RANGES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={range === value} className={cx(styles.range, range === value && styles.rangeOn)} onClick={() => setRange(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <QueryState queries={[query]}>
        {({ stream, account }) => (
          <>
            <section aria-labelledby="videos">
              <h2 id="videos" className={styles.sectionTitle}>
                Course videos
              </h2>
              <Stream s={stream} />
            </section>
            <section aria-labelledby="account">
              <h2 id="account" className={styles.sectionTitle}>
                bunny.net account
              </h2>
              <Account a={account} />
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
