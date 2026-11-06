'use client';

import { useEffect, useRef, useState } from 'react';
import type { LogRange, LogStats } from '@/features/logs/types';
import { formatNumber } from '@/shared/lib/format';
import { LOCALE } from '@/shared/lib/constants';
import styles from './LogsChart.module.css';

const HEIGHT = 160;
const AXIS_BOTTOM = 22;
const AXIS_LEFT = 36;
// Room above the top gridline for its label.
const TOP = 8;
const MAX_BAR = 24;
const GAP = 2;
const RADIUS = 4;

// 0 / half / max ticks on a round number, so the axis reads cleanly.
function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((m) => m * 2 >= value) ?? 10 * magnitude;
  return step * 2;
}

// A column with a 4px rounded data-end and a square base on the baseline.
function columnPath(x: number, y: number, width: number, height: number) {
  const r = Math.min(RADIUS, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}

const timeLabel = (iso: string, range: LogRange) =>
  range === '24h'
    ? new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false })
    : new Date(iso).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric' });

const bucketLabel = (iso: string, range: LogRange) => {
  const start = new Date(iso);
  const end = new Date(start.getTime() + (range === '24h' ? 1 : 6) * 60 * 60 * 1000);
  const day = start.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
  const t = (d: Date) => d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day}, ${t(start)}–${t(end)}`;
};

// Requests per hour (24h) or per 6 hours (7d). One series, so the title names
// it instead of a legend; each column shows its count and errors on hover.
export default function LogsChart({ stats, range }: { stats: LogStats; range: LogRange }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { buckets } = stats;
  const plotW = Math.max(0, width - AXIS_LEFT);
  const plotH = HEIGHT - AXIS_BOTTOM - TOP;
  const slot = buckets.length ? plotW / buckets.length : 0;
  const barW = Math.max(1, Math.min(MAX_BAR, slot - GAP));
  const max = niceMax(Math.max(0, ...buckets.map((b) => b.total)));
  const y = (value: number) => TOP + plotH - (value / max) * plotH;
  // About six time labels across, whatever the width.
  const labelEvery = Math.max(1, Math.ceil(buckets.length / 6));
  const hovered = hover === null ? null : buckets[hover];

  return (
    <figure className={styles.card}>
      <figcaption className={styles.header}>
        <span className={styles.title}>Requests</span>
        <span className={styles.summary}>
          <strong>{formatNumber(stats.total)}</strong> in the last {range === '24h' ? '24 hours' : '7 days'}
          {stats.errors > 0 && <> · {formatNumber(stats.errors)} with server errors</>}
        </span>
      </figcaption>

      <div ref={wrapRef} className={styles.plot} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={`Requests over time: ${formatNumber(stats.total)} in total. Every request is listed in the table below.`}>
            {[0, max / 2, max].map((tick) => (
              <g key={tick}>
                <line x1={AXIS_LEFT} x2={width} y1={y(tick)} y2={y(tick)} className={styles.grid} />
                <text x={AXIS_LEFT - 8} y={y(tick)} dy="0.32em" textAnchor="end" className={styles.axis}>
                  {formatNumber(tick)}
                </text>
              </g>
            ))}
            {buckets.map((bucket, i) => {
              const x = AXIS_LEFT + i * slot + (slot - barW) / 2;
              const h = TOP + plotH - y(bucket.total);
              return (
                <g key={bucket.start}>
                  {h > 0 && <path d={columnPath(x, y(bucket.total), barW, h)} className={hover === i ? styles.barActive : styles.bar} />}
                  {i % labelEvery === 0 && (
                    <text x={AXIS_LEFT + i * slot + slot / 2} y={HEIGHT - 6} textAnchor="middle" className={styles.axis}>
                      {timeLabel(bucket.start, range)}
                    </text>
                  )}
                  {/* The whole slot is the hit target, so short or empty columns are easy to hover. */}
                  <rect x={AXIS_LEFT + i * slot} y={0} width={slot} height={TOP + plotH} className={styles.hit} onPointerEnter={() => setHover(i)} />
                </g>
              );
            })}
          </svg>
        )}

        {hovered && hover !== null && (
          <div className={styles.tooltip} style={{ transform: `translateX(${Math.min(Math.max(AXIS_LEFT + hover * slot + slot / 2, 80), width - 80)}px) translateX(-50%)` }}>
            <span>
              <strong>{formatNumber(hovered.total)}</strong> {hovered.total === 1 ? 'request' : 'requests'}
              {hovered.errors > 0 && ` · ${formatNumber(hovered.errors)} errors`}
            </span>
            <span className={styles.tipTime}>{bucketLabel(hovered.start, range)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
