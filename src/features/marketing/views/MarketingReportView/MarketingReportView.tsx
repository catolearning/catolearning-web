'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMarketingReport } from '@/features/marketing/queries/report';
import type { CouponRow, SourceRow } from '@/features/marketing/types';
import { formatCurrency, formatNumber } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import styles from './MarketingReportView.module.css';

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
  { value: 'all', label: 'All time' },
];

const conversion = (row: SourceRow) => (row.signups ? `${Math.round((row.purchases / row.signups) * 100)}%` : '—');

// Where students come from and what each source and coupon sells. Sources are
// captured from links (utm_source, utm_medium, utm_campaign) and referring sites.
export default function MarketingReportView() {
  const [days, setDays] = useState('30');
  const reportQuery = useMarketingReport(days);

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <label htmlFor="marketing-period" className="sr-only">
          Period
        </label>
        <Select id="marketing-period" size="sm" value={days} onChange={(e) => setDays(e.target.value)} className={styles.period}>
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>

      <QueryState queries={[reportQuery]}>
        {(report) => (
          <>
            <dl className={styles.totals}>
              <div className={styles.total}>
                <dt>New students</dt>
                <dd>{formatNumber(report.totals.signups)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Courses sold</dt>
                <dd>{formatNumber(report.totals.purchases)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Revenue</dt>
                <dd>{formatCurrency(report.totals.revenue)}</dd>
              </div>
            </dl>

            <section className={styles.panel}>
              <h2 className={styles.heading}>Traffic sources</h2>
              <div className={styles.scroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Source</th>
                      <th scope="col">Campaign</th>
                      <th scope="col" className={styles.num}>
                        Sign-ups
                      </th>
                      <th scope="col" className={styles.num}>
                        Sales
                      </th>
                      <th scope="col" className={styles.num}>
                        Sales per sign-up
                      </th>
                      <th scope="col" className={styles.num}>
                        Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.sources.length === 0 && (
                      <tr>
                        <td colSpan={6} className={styles.empty}>
                          No sign-ups or sales in this period.
                        </td>
                      </tr>
                    )}
                    {report.sources.map((row) => (
                      <tr key={`${row.source}|${row.medium}|${row.campaign}`}>
                        <td>
                          <span className={styles.source}>{row.source}</span>
                          {row.medium && <span className={styles.secondary}>{row.medium}</span>}
                        </td>
                        <td>{row.campaign ?? '—'}</td>
                        <td className={styles.num}>{formatNumber(row.signups)}</td>
                        <td className={styles.num}>{formatNumber(row.purchases)}</td>
                        <td className={styles.num}>{conversion(row)}</td>
                        <td className={styles.num}>{formatCurrency(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={styles.note}>
                Tag the links you share so they show up here, e.g. <code>?utm_source=youtube&amp;utm_campaign=paper1-playlist</code>. Visits from Google,
                YouTube, Facebook and other sites are picked up without tags. People counted under &quot;direct / unknown&quot; signed up before tracking
                began, typed the address in, or blocked cookies.
              </p>
            </section>

            <section className={styles.panel}>
              <div className={styles.headingRow}>
                <h2 className={styles.heading}>Coupons</h2>
                <Link href="/admin/coupons" className={styles.link}>
                  Manage coupons
                </Link>
              </div>
              <div className={styles.scroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Code</th>
                      <th scope="col" className={styles.num}>
                        Sales
                      </th>
                      <th scope="col" className={styles.num}>
                        Discount given
                      </th>
                      <th scope="col" className={styles.num}>
                        Revenue
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.coupons.length === 0 && (
                      <tr>
                        <td colSpan={4} className={styles.empty}>
                          No coupon sales in this period.
                        </td>
                      </tr>
                    )}
                    {report.coupons.map((row: CouponRow) => (
                      <tr key={row.code}>
                        <td>
                          <code>{row.code}</code>
                        </td>
                        <td className={styles.num}>{formatNumber(row.purchases)}</td>
                        <td className={styles.num}>{formatCurrency(row.discountGiven)}</td>
                        <td className={styles.num}>{formatCurrency(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
