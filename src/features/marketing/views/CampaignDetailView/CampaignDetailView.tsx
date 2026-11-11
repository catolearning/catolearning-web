'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { useAddSpend, useCampaign, useDeleteSpend } from '@/features/marketing/queries/campaigns';
import { campaignLink, campaignStatus, formatReturn, labelOf, MEDIUMS, returnOnSpend, SOURCES } from '@/features/marketing/lib/campaigns';
import { today } from '@/features/marketing/lib/days';
import type { CampaignDetail } from '@/features/marketing/types';
import { formatCurrency, formatDate, formatNumber } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import { IconChevronLeft, IconTrash } from '@/shared/ui/icons';
import styles from './CampaignDetailView.module.css';

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');
const perSale = (spend: number, sales: number) => (sales && spend ? formatCurrency(Math.round(spend / sales)) : '—');

function ShareLink({ campaign }: { campaign: CampaignDetail }) {
  const toast = useToast();
  const link = campaignLink(campaign, window.location.origin);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    // Large enough to print sharp on an A4 poster.
    QRCode.toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => current && setQr(url))
      .catch(() => current && setQr(null));
    return () => {
      current = false;
    };
  }, [link]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Link copied');
    } catch {
      window.prompt('Copy the link', link);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby="share">
      <h2 id="share" className={styles.heading}>
        Link to share
      </h2>
      <div className={styles.share}>
        <div className={styles.linkBox}>
          <label htmlFor="campaign-link" className={styles.label}>
            Use this link in the ad, post or message
          </label>
          <Input id="campaign-link" value={link} readOnly onFocus={(e) => e.target.select()} />
          <div className={styles.row}>
            <Button size="sm" onClick={copy}>
              Copy link
            </Button>
            <Button size="sm" variant="secondary" href={link} target="_blank" rel="noopener noreferrer">
              Open
            </Button>
          </div>
          <p className={styles.hint}>
            {campaign.couponCode
              ? `The coupon ${campaign.couponCode} is in the link, so it's applied at checkout by itself. Sales with the code also count while the campaign runs, even without the link.`
              : 'Visits, sign-ups and sales by this link count for the campaign.'}
          </p>
        </div>
        {qr && (
          <div className={styles.qr}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL */}
            <img src={qr} alt={`QR code for ${campaign.name}`} width={160} height={160} />
            <a href={qr} download={`${campaign.slug}-qr.png`} className={styles.download}>
              Download QR code
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

function Spend({ campaign }: { campaign: CampaignDetail }) {
  const toast = useToast();
  const addSpend = useAddSpend();
  const deleteSpend = useDeleteSpend();
  const [day, setDay] = useState(today);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount.replace(/[₹,\s]/g, ''));
    if (!(value > 0)) {
      toast.error('Enter the amount spent');
      return;
    }
    addSpend.mutate(
      { campaignId: campaign._id, input: { day, amount: value, note } },
      {
        onSuccess: () => {
          setAmount('');
          setNote('');
          toast.success('Spend added');
        },
        onError: (error) => toast.error(error.message),
      }
    );
  };

  return (
    <section className={styles.panel} aria-labelledby="spend">
      <h2 id="spend" className={styles.heading}>
        Spend
      </h2>
      <form className={styles.spendForm} onSubmit={submit}>
        <label className={styles.field}>
          <span className={styles.label}>Day</span>
          <Input type="date" size="sm" value={day} max={today()} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Amount (₹)</span>
          <Input size="sm" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1500" required />
        </label>
        <label className={`${styles.field} ${styles.grow}`}>
          <span className={styles.label}>Note (optional)</span>
          <Input size="sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Meta Ads bill, poster printing…" maxLength={200} />
        </label>
        <Button type="submit" size="sm" disabled={addSpend.isPending}>
          Add
        </Button>
      </form>
      {campaign.spends.length > 0 ? (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Note</th>
                <th scope="col" className={styles.num}>
                  Amount
                </th>
                <th scope="col">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {campaign.spends.map((s) => (
                <tr key={s._id}>
                  <td className={styles.nowrap}>{formatDate(`${s.day}T00:00:00+05:30`)}</td>
                  <td>{s.note || '—'}</td>
                  <td className={styles.num}>{formatCurrency(s.amount)}</td>
                  <td className={styles.num}>
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label={`Remove ${formatCurrency(s.amount)} on ${s.day}`}
                      disabled={deleteSpend.isPending}
                      onClick={() => deleteSpend.mutate({ campaignId: campaign._id, spendId: s._id }, { onError: (error) => toast.error(error.message) })}
                    >
                      <IconTrash />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={styles.empty}>No spend yet. Add what you pay for ads, boosts or printing to see the return.</p>
      )}
    </section>
  );
}

function Days({ campaign }: { campaign: CampaignDetail }) {
  if (!campaign.days.length) return null;
  return (
    <section className={styles.panel} aria-labelledby="by-day">
      <h2 id="by-day" className={styles.heading}>
        By day
      </h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className={styles.num}>
                Visits
              </th>
              <th scope="col" className={styles.num}>
                Sign-ups
              </th>
              <th scope="col" className={styles.num}>
                Sales
              </th>
              <th scope="col" className={styles.num}>
                Revenue
              </th>
              <th scope="col" className={styles.num}>
                Spend
              </th>
            </tr>
          </thead>
          <tbody>
            {campaign.days.map((d) => (
              <tr key={d.day}>
                <td className={styles.nowrap}>{formatDate(`${d.day}T00:00:00+05:30`)}</td>
                <td className={styles.num}>{formatNumber(d.visits)}</td>
                <td className={styles.num}>{formatNumber(d.signups)}</td>
                <td className={styles.num}>{formatNumber(d.sales)}</td>
                <td className={styles.num}>{formatCurrency(d.revenue)}</td>
                <td className={styles.num}>{formatCurrency(d.spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// One campaign: its link and QR code, what it brought in, the spend typed in for it, and its numbers per day.
export default function CampaignDetailView({ campaignId }: { campaignId: string }) {
  const campaignQuery = useCampaign(campaignId);

  return (
    <div className={styles.page}>
      <Link href="/admin/campaigns" className={styles.back}>
        <IconChevronLeft /> All campaigns
      </Link>
      <QueryState queries={[campaignQuery]}>
        {(campaign) => {
          const { stats } = campaign;
          const status = campaignStatus(campaign);
          const tiles = [
            { label: 'Visits', value: formatNumber(stats.visits) },
            { label: 'Sign-ups', value: formatNumber(stats.signups), detail: `${percent(stats.signups, stats.visits)} of visits` },
            { label: 'Sales', value: formatNumber(stats.sales) },
            { label: 'Revenue', value: formatCurrency(stats.revenue) },
            { label: 'Spend', value: formatCurrency(stats.spend), detail: campaign.budget ? `of ${formatCurrency(campaign.budget)} budget` : undefined },
            { label: 'Cost per sale', value: perSale(stats.spend, stats.sales) },
            { label: 'Return on spend', value: formatReturn(returnOnSpend(stats)), detail: stats.spend ? 'revenue per ₹1 spent' : 'add spend to see it' },
          ];
          return (
            <>
              <header className={styles.header}>
                <h1 className={styles.title}>{campaign.name}</h1>
                <p className={styles.meta}>
                  <Badge tone={status.tone}>{status.label}</Badge>
                  <span>{`${labelOf(SOURCES, campaign.source)} · ${labelOf(MEDIUMS, campaign.medium)}`}</span>
                  {(campaign.startsAt || campaign.endsAt) && (
                    <span>{`${campaign.startsAt ? formatDate(campaign.startsAt) : 'Started'} – ${campaign.endsAt ? formatDate(campaign.endsAt) : 'no end date'}`}</span>
                  )}
                </p>
                {campaign.notes && <p className={styles.notes}>{campaign.notes}</p>}
              </header>
              <dl className={styles.tiles}>
                {tiles.map((t) => (
                  <div key={t.label} className={styles.tile}>
                    <dt>{t.label}</dt>
                    <dd>{t.value}</dd>
                    {t.detail && <dd className={styles.tileDetail}>{t.detail}</dd>}
                  </div>
                ))}
              </dl>
              <ShareLink campaign={campaign} />
              <Spend campaign={campaign} />
              <Days campaign={campaign} />
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
