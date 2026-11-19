'use client';

import { useState } from 'react';
import { useFollowUps, useSendReminder } from '@/features/marketing/queries/messaging';
import type { FollowUp, MessageChannels } from '@/features/marketing/types';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { optionsFrom } from '@/shared/data-table/FilterBar';
import { formatCurrency, formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import { useToast } from '@/shared/ui/Toast';
import styles from './FollowUpsView.module.css';
import { firstName } from '@/shared/lib/names';

const KIND_NOTE = { course: '', bundle: ' (bundle)', testSeries: ' (test series)', liveSeries: ' (live test series)', studyMaterial: ' (study material)' } as const;
const productLabel = (p: FollowUp['product']) => `${p.title}${KIND_NOTE[p.kind]}`;

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '14', label: 'Last 14 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

// The table searches top-level fields only.
type Row = FollowUp & { studentName: string; studentEmail: string; courseTitle: string };

const productUrl = (row: FollowUp) => `${window.location.origin}${row.product.path}`;
const personalNote = (row: FollowUp) =>
  `Hi ${firstName(row.student.name) || 'there'}, this is the catolearning team. You started enrolling in ${row.product.title} but the payment didn't go through. Did something go wrong, or can I answer any questions? ${productUrl(row)}`;

function Contact({ row, channels }: { row: Row; channels: MessageChannels }) {
  const toast = useToast();
  const remind = useSendReminder();
  const canRemind = row.student.marketingOptIn && (channels.email || channels.whatsappReminder);
  const digits = row.student.phone?.replace(/\D/g, '');

  return (
    <span className={styles.actions}>
      {/* Personal messages from the admin's own WhatsApp and email, for anyone. */}
      {digits && (
        <a className={styles.action} href={`https://wa.me/${digits}?text=${encodeURIComponent(personalNote(row))}`} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
      )}
      <a
        className={styles.action}
        href={`mailto:${row.student.email}?subject=${encodeURIComponent(`Your ${row.product.title} enrollment`)}&body=${encodeURIComponent(personalNote(row))}`}
      >
        Email
      </a>
      {canRemind && (
        <button
          type="button"
          className={styles.action}
          disabled={remind.isPending}
          onClick={() => remind.mutate(row._id, { onSuccess: () => toast.success('Reminder sent'), onError: (e) => toast.error(e.message) })}
        >
          {row.reminderSentAt ? 'Remind again' : 'Send reminder'}
        </button>
      )}
    </span>
  );
}

const columnsFor = (channels: MessageChannels): Column<Row>[] => [
  {
    key: 'studentName',
    label: 'Student',
    render: (row) => (
      <span className={styles.stack}>
        <span>{row.student.name || 'No name'}</span>
        <span className={styles.secondary}>{row.student.email}</span>
        {row.student.phone && <span className={styles.secondary}>{row.student.phone}</span>}
      </span>
    ),
  },
  {
    key: 'courseTitle',
    label: 'Course',
    render: (row) => (
      <span className={styles.stack}>
        <span>{productLabel(row.product)}</span>
        <span className={styles.secondary}>{`${formatCurrency(row.amount)}${row.couponCode ? ` with ${row.couponCode}` : ''}`}</span>
      </span>
    ),
  },
  {
    key: 'createdAt',
    label: 'Last try',
    render: (row) => (
      <span className={styles.stack}>
        <span className={styles.nowrap}>{formatDateTime(row.createdAt)}</span>
        <span className={styles.secondary}>{`${row.status === 'failed' ? 'Payment failed' : 'Left before paying'}${row.attempts > 1 ? ` · ${row.attempts} tries` : ''}`}</span>
      </span>
    ),
  },
  {
    key: 'updates',
    label: 'Updates',
    render: (row) => (
      <span className={styles.stack}>
        <Badge tone={row.student.marketingOptIn ? 'success' : 'neutral'}>{row.student.marketingOptIn ? 'Opted in' : 'Not opted in'}</Badge>
        {row.reminderSentAt && <span className={styles.secondary}>{`Reminded ${formatDateTime(row.reminderSentAt)}`}</span>}
      </span>
    ),
  },
  { key: 'contact', label: 'Contact', render: (row) => <Contact row={row} channels={channels} /> },
];

// Students who started paying and didn't finish: the warmest leads there are.
// Anyone can be contacted personally (WhatsApp or email from the admin's own
// account); the automatic reminder only goes to students who opted in.
export default function FollowUpsView() {
  const [days, setDays] = useState('14');
  const followUpsQuery = useFollowUps(days);

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <p className={styles.intro}>
          Students who started paying for a course, bundle or series and didn&apos;t finish. Students who opted in to updates also get one reminder automatically, an hour after leaving.
        </p>
        <label htmlFor="follow-up-period" className="sr-only">
          Period
        </label>
        <Select id="follow-up-period" size="sm" value={days} onChange={(e) => setDays(e.target.value)} className={styles.period}>
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
      </div>
      <QueryState queries={[followUpsQuery]}>
        {({ channels, followUps }) => (
          <>
            {!channels.email && !channels.whatsappReminder && (
              <p className={styles.notice}>Automatic reminders are off until email (Resend) or WhatsApp is set up. See the Messages page.</p>
            )}
            <CollectionTable
              columns={columnsFor(channels)}
              rows={followUps.map((f) => ({ ...f, studentName: f.student.name, studentEmail: f.student.email, courseTitle: f.product.title }))}
              searchKeys={['studentName', 'studentEmail', 'courseTitle']}
              searchText={(row) => `${row.student.phone ?? ''} ${row.couponCode ?? ''}`}
              filters={[
                {
                  id: 'course',
                  label: 'Any course',
                  options: optionsFrom(followUps, (f) => ({ value: f.product._id, label: productLabel(f.product) })),
                  test: (row, v) => row.product._id === v,
                },
                {
                  id: 'status',
                  label: 'Pending or failed',
                  options: [
                    { value: 'pending', label: 'Left at checkout' },
                    { value: 'failed', label: 'Payment failed' },
                  ],
                  test: (row, v) => row.status === v,
                },
                {
                  id: 'optIn',
                  label: 'Any student',
                  options: [
                    { value: 'yes', label: 'Opted in to updates' },
                    { value: 'no', label: 'Not opted in' },
                    { value: 'phone', label: 'Has a phone number' },
                  ],
                  test: (row, v) => (v === 'phone' ? Boolean(row.student.phone) : row.student.marketingOptIn === (v === 'yes')),
                },
                {
                  id: 'reminded',
                  label: 'Reminded or not',
                  options: [
                    { value: 'yes', label: 'Reminder sent' },
                    { value: 'no', label: 'Not reminded' },
                  ],
                  test: (row, v) => Boolean(row.reminderSentAt) === (v === 'yes'),
                },
              ]}
              searchPlaceholder="Search student, email, phone or course…"
              emptyLabel="No unfinished checkouts in this period."
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
