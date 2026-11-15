'use client';

import { useId, useState } from 'react';
import type { Series } from '@/features/system/types';
import styles from './LineChart.module.css';

interface LineChartProps {
  title: string;
  /** One or two lines (e.g. inbound and outbound). */
  lines: { label: string; series: Series; tone: 'primary' | 'secondary' }[];
  format: (value: number) => string;
  /** A fixed top (100 for percentages); otherwise the highest point. */
  max?: number;
  /** A dashed line, e.g. the warning level. */
  threshold?: number;
  /** One point per day (Bunny's charts): label dates, not times. */
  daily?: boolean;
}

const W = 600;
const H = 160;
const time = (t: number, long: boolean, daily = false) =>
  daily
    ? new Date(t * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    : new Date(t * 1000).toLocaleString('en-IN', long ? { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' } : { hour: 'numeric', minute: '2-digit' });

// A small area chart drawn in SVG (no chart library): hover or tap shows the value at that time.
export default function LineChart({ title, lines, format, max, threshold, daily = false }: LineChartProps) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const all = lines.flatMap((l) => l.series);
  if (all.length < 2) {
    return (
      <figure className={styles.chart}>
        <figcaption className={styles.title}>{title}</figcaption>
        <p className={styles.empty}>No data for this period yet.</p>
      </figure>
    );
  }
  const t0 = Math.min(...all.map((p) => p[0]));
  const t1 = Math.max(...all.map((p) => p[0]));
  const top = max ?? (Math.max(...all.map((p) => p[1]), threshold ?? 0) * 1.1 || 1);
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v: number) => H - (Math.min(v, top) / top) * H;
  const path = (s: Series) => s.map(([t, v], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const long = t1 - t0 > 24 * 3600;
  const first = lines[0].series;
  const point = hover != null ? first[hover] : first.at(-1);
  const latest = (s: Series) => (hover != null ? s[Math.min(hover, s.length - 1)] : s.at(-1));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < first.length; i++) if (Math.abs(first[i][0] - t) < Math.abs(first[best][0] - t)) best = i;
    setHover(best);
  };

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.head}>
        <span className={styles.title}>{title}</span>
        <span className={styles.values}>
          {lines.map((l) => (
            <span key={l.label} className={styles.value}>
              <span className={styles[l.tone]} aria-hidden="true" />
              {`${lines.length > 1 ? `${l.label} ` : ''}${format(latest(l.series)?.[1] ?? 0)}`}
            </span>
          ))}
          <span className={styles.when}>{point ? (hover != null || daily ? time(point[0], long, daily) : 'now') : ''}</span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={styles.svg} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={`${title} over time`}>
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.25" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {threshold != null && <line x1="0" x2={W} y1={y(threshold)} y2={y(threshold)} className={styles.threshold} />}
        {lines.map((l, i) => (
          <g key={l.label} className={styles[l.tone]}>
            {i === 0 && <path d={`${path(l.series)}L${x(l.series.at(-1)![0])},${H}L${x(l.series[0][0])},${H}Z`} fill={`url(#${id}-fill)`} stroke="none" />}
            <path d={path(l.series)} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        {hover != null && point && <line x1={x(point[0])} x2={x(point[0])} y1="0" y2={H} className={styles.cursor} />}
      </svg>
      <div className={styles.axis}>
        <span>{time(t0, long, daily)}</span>
        <span>{time(t1, long, daily)}</span>
      </div>
    </figure>
  );
}
