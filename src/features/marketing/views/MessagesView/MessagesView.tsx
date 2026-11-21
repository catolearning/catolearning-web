'use client';

import { useState } from 'react';
import { useCourses, type ListedCourse } from '@/features/courses';
import { useAnnounceCourse, useMessages, useSentEmail, useSentMessages } from '@/features/marketing/queries/messaging';
import Link from 'next/link';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import type { MessageKind, MessagesOverview, OutboundMessage } from '@/features/marketing/types';
import CollectionTable, { type Column } from '@/shared/data-table/CollectionTable';
import { DATE_OPTIONS } from '@/shared/data-table/FilterBar';
import { useRemoteList } from '@/shared/data-table/Pagination';
import { formatDateTime, formatNumber } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import { useToast } from '@/shared/ui/Toast';
import styles from './MessagesView.module.css';

const KIND_LABEL: Record<MessageKind, string> = {
  receipt: 'Receipt',
  checkout_reminder: 'Checkout reminder',
  announcement: 'Announcement',
  live_reminder: 'Live test reminder',
  admin_alert: 'Alert to admins',
  enrollment_alert: 'New enrollment (to admins)',
  enrollment_digest: 'Daily enrollment summary',
};
const STATUS_TONE = { sent: 'success', failed: 'danger', skipped: 'neutral' } as const;

type Row = OutboundMessage & { studentName: string; kindLabel: string };

// One sent email, as the student got it, in a sandboxed frame (no scripts run).
function SentEmail({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useSentEmail(id);
  return (
    <Modal onClose={onClose} className={styles.emailModal}>
      <ModalHeader title={query.data?.subject ?? 'Email'} onClose={onClose} />
      <QueryState queries={[query]}>{(email) => <iframe title="The email as sent" sandbox="" srcDoc={email.html} className={styles.emailFrame} />}</QueryState>
    </Modal>
  );
}

const columnsFor = (open: (id: string) => void): Column<Row>[] => [
  ...COLUMNS,
  {
    key: 'view',
    label: 'Email',
    render: (row) =>
      row.channel === 'email' && row.subject !== null ? (
        <Button size="sm" variant="secondary" onClick={() => open(row._id)}>
          View
        </Button>
      ) : (
        <span className={styles.secondary}>{row.channel === 'email' ? 'Not saved' : '—'}</span>
      ),
  },
];

const COLUMNS: Column<Row>[] = [
  { key: 'createdAt', label: 'Sent', render: (row) => <span className={styles.nowrap}>{formatDateTime(row.createdAt)}</span> },
  {
    key: 'studentName',
    label: 'Student',
    render: (row) => (
      <span className={styles.stack}>
        <span>{row.studentName || 'Deleted student'}</span>
        {row.to && <span className={styles.secondary}>{row.to}</span>}
      </span>
    ),
  },
  {
    key: 'kindLabel',
    label: 'Message',
    render: (row) => (
      <span className={styles.stack}>
        <span>{`${row.kindLabel} · ${row.channel === 'email' ? 'Email' : 'WhatsApp'}`}</span>
        {row.courseTitle && <span className={styles.secondary}>{row.courseTitle}</span>}
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => (
      <span className={styles.stack}>
        <Badge tone={STATUS_TONE[row.status]}>{row.status === 'sent' ? 'Sent' : row.status === 'failed' ? 'Failed' : 'Skipped'}</Badge>
        {row.error && <span className={styles.secondary}>{row.error}</span>}
      </span>
    ),
  },
];

function Channels({ overview }: { overview: MessagesOverview }) {
  const { channels } = overview;
  const line = (ready: boolean, name: string, setup: string) => (
    <li className={styles.channel}>
      <Badge tone={ready ? 'success' : 'neutral'}>{ready ? 'On' : 'Off'}</Badge>
      <span>
        {name}
        {!ready && <span className={styles.secondary}>{setup}</span>}
      </span>
    </li>
  );
  return (
    <section className={styles.panel} aria-labelledby="channels">
      <h2 id="channels" className={styles.heading}>
        Channels
      </h2>
      <ul className={styles.channels}>
        {line(channels.email, 'Email: receipts, reminders and announcements', 'Set RESEND_API_KEY and EMAIL_FROM on the server.')}
        {line(channels.whatsappReminder, 'WhatsApp checkout reminders', 'Set WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_TEMPLATE_REMINDER.')}
        {line(channels.whatsappAnnouncement, 'WhatsApp announcements', 'Set WHATSAPP_TEMPLATE_ANNOUNCEMENT too.')}
      </ul>
      <p className={styles.note}>
        {`${formatNumber(overview.optedIn)} students asked for updates, ${formatNumber(overview.optedInWithPhone)} of them with a WhatsApp number. Only they get reminders and announcements; receipts go to every buyer.`}
      </p>
    </section>
  );
}

function Announce({ overview, courses }: { overview: MessagesOverview; courses: ListedCourse[] }) {
  const toast = useToast();
  const announce = useAnnounceCourse();
  const listed = courses.filter((c) => c.isPublished || c.isComingSoon);
  const [courseId, setCourseId] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [email, setEmail] = useState(overview.channels.email);
  const [whatsapp, setWhatsapp] = useState(overview.channels.whatsappAnnouncement);
  const [confirming, setConfirming] = useState(false);
  const course = listed.find((c) => c._id === courseId);
  const canSend = Boolean(course) && ((email && overview.channels.email) || (whatsapp && overview.channels.whatsappAnnouncement));

  const send = () => {
    setConfirming(false);
    announce.mutate(
      { courseId, couponCode: couponCode.trim() || null, email: email && overview.channels.email, whatsapp: whatsapp && overview.channels.whatsappAnnouncement },
      {
        onSuccess: ({ recipients }) => {
          toast.success(`Sending to ${formatNumber(recipients)} student${recipients === 1 ? '' : 's'}`);
          setCouponCode('');
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

  return (
    <section className={styles.panel} aria-labelledby="announce">
      <h2 id="announce" className={styles.heading}>
        Announce a course
      </h2>
      <div className={styles.form}>
        <p className={styles.secondary}>Goes to students who asked for updates and don&apos;t have the course yet.</p>
        <label className={styles.field}>
          <span className={styles.label}>Course</span>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Choose a course</option>
            {listed.map((c) => (
              <option key={c._id} value={c._id}>
                {c.isComingSoon ? `${c.courseTitle} (coming soon)` : c.courseTitle}
              </option>
            ))}
          </Select>
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Coupon code (optional)</span>
          <Input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="LAUNCH20" maxLength={30} />
        </label>
        <fieldset className={styles.field}>
          <legend className={styles.label}>Send by</legend>
          <label className={styles.check}>
            <input type="checkbox" checked={email && overview.channels.email} disabled={!overview.channels.email} onChange={(e) => setEmail(e.target.checked)} />
            Email
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={whatsapp && overview.channels.whatsappAnnouncement}
              disabled={!overview.channels.whatsappAnnouncement}
              onChange={(e) => setWhatsapp(e.target.checked)}
            />
            WhatsApp
          </label>
        </fieldset>
        <Button onClick={() => setConfirming(true)} disabled={!canSend || announce.isPending} className={styles.send}>
          {announce.isPending ? 'Sending…' : 'Send announcement'}
        </Button>
      </div>
      {confirming && course && (
        <ConfirmDialog
          title="Send this announcement?"
          message={`Every opted-in student without ${course.courseTitle} gets it${couponCode.trim() ? `, with the code ${couponCode.trim()}` : ''}. This can't be undone.`}
          confirmLabel="Send"
          onConfirm={send}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

// Every message sent, a page at a time: the server searches and filters them all (./sent).
function SentMessages({ courses, onView }: { courses: ListedCourse[]; onView: (id: string) => void }) {
  const list = useRemoteList([
    { id: 'kind', label: 'Any kind', options: Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label })) },
    {
      id: 'channel',
      label: 'Email or WhatsApp',
      options: [
        { value: 'email', label: 'Email' },
        { value: 'whatsapp', label: 'WhatsApp' },
      ],
    },
    {
      id: 'status',
      label: 'Any status',
      options: [
        { value: 'sent', label: 'Sent' },
        { value: 'failed', label: 'Failed' },
        { value: 'skipped', label: 'Skipped (no number)' },
      ],
    },
    { id: 'course', label: 'Any course', options: courses.map((c) => ({ value: c._id, label: c.courseTitle })) },
    { id: 'date', label: 'Any time', options: DATE_OPTIONS },
  ]);
  const sentQuery = useSentMessages(list.params);
  return (
    <QueryState queries={[sentQuery]}>
      {(page) => (
        <CollectionTable
          columns={columnsFor(onView)}
          rows={page.rows.map((m) => ({ ...m, studentName: m.student?.name ?? '', kindLabel: KIND_LABEL[m.kind] ?? m.kind }))}
          remote={{ list, total: page.total, all: page.all, isFetching: sentQuery.isPlaceholderData }}
          noun="messages"
          searchPlaceholder="Search student, address, subject, course or error…"
          emptyLabel="Nothing sent yet."
        />
      )}
    </QueryState>
  );
}

// Email and WhatsApp: which channels are set up, a course announcement, and every message sent.
export default function MessagesView() {
  const [viewing, setViewing] = useState<string | null>(null);
  const messagesQuery = useMessages();
  const coursesQuery = useCourses();

  return (
    <QueryState queries={[messagesQuery, coursesQuery]}>
      {(overview, courses) => (
        <div className={styles.page}>
          <div className={styles.top}>
            <Channels overview={overview} />
            <Announce overview={overview} courses={courses} />
          </div>
          <section aria-labelledby="sent">
            <h2 id="sent" className={styles.sectionTitle}>
              Sent messages
            </h2>
            <p className={styles.secondary}>
              Open any email to see exactly what the student got (emails sent before this was added weren&apos;t saved). Change the wording on{' '}
              <Link href="/admin/email-templates" className={styles.link}>
                Email Templates
              </Link>
              .
            </p>
            <SentMessages courses={courses} onView={setViewing} />
          </section>
          {viewing && <SentEmail id={viewing} onClose={() => setViewing(null)} />}
        </div>
      )}
    </QueryState>
  );
}
