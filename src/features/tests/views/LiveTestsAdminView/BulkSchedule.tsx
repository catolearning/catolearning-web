'use client';

import { useMemo, useState } from 'react';
import { useCreateLiveTestsBulk } from '@/features/tests/queries/mockTests';
import type { LiveSeries, LiveTest, MockTestSummary } from '@/features/tests/types';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import Select from '@/shared/ui/Select';
import Toggle from '@/shared/ui/Toggle';
import { useToast } from '@/shared/ui/Toast';
import styles from './LiveTestsAdminView.module.css';

const DAY_MS = 24 * 60 * 60 * 1000;
const when = (ms: number) => new Date(ms).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

// Schedules several live tests of a live series in one go: the first at a date and time, then one every N
// days at the same time ("every Sunday at 10 am"), each titled "<prefix> <n>", in the order ticked.
// Tests already held live in the series are marked.
export default function BulkSchedule({ series, tests, lives, onClose }: { series: LiveSeries[]; tests: MockTestSummary[]; lives: LiveTest[]; onClose: () => void }) {
  const toast = useToast();
  const create = useCreateLiveTestsBulk();
  const [seriesId, setSeriesId] = useState(series[0]?._id ?? '');
  const chosen = series.find((s) => s._id === seriesId);
  const byId = new Map(tests.map((t) => [t._id, t]));
  const scheduled = new Set(lives.filter((l) => l.series?._id === seriesId).map((l) => l.test._id));
  // Any test with questions; fresh unpublished ones keep their answers private until the live test.
  const usable = useMemo(() => tests.filter((t) => t.questionCount > 0), [tests]);
  const [picked, setPicked] = useState<string[]>([]);
  const [first, setFirst] = useState('');
  const [everyDays, setEveryDays] = useState(7);
  const existing = lives.filter((l) => l.series?._id === seriesId).length;
  const [prefix, setPrefix] = useState(chosen ? `${chosen.title} – Live Test` : 'Live Test');
  const [firstNumber, setFirstNumber] = useState(existing + 1);
  const [entryMinutes, setEntryMinutes] = useState(15);
  const [seriesOnly, setSeriesOnly] = useState(true);
  const [publish, setPublish] = useState(false);

  const pickSeries = (id: string) => {
    const s = series.find((x) => x._id === id);
    setSeriesId(id);
    setPicked([]);
    setPrefix(s ? `${s.title} – Live Test` : 'Live Test');
    setFirstNumber(lives.filter((l) => l.series?._id === id).length + 1);
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  // In the order ticked: that's the order they're held in.
  const ordered = picked;
  const firstMs = first ? new Date(first).getTime() : NaN;

  const submit = () => {
    if (!seriesId || !ordered.length || Number.isNaN(firstMs)) return toast.warn('Pick a series, its tests and the first date');
    create.mutate(
      {
        liveSeriesId: seriesId,
        testIds: ordered,
        firstStartsAt: new Date(firstMs).toISOString(),
        everyDays,
        titlePrefix: prefix.trim(),
        firstNumber,
        entryMinutes,
        isFree: !seriesOnly,
        isPublished: publish,
      },
      {
        onSuccess: (made) => {
          toast.success(`Scheduled ${made.length} live ${made.length === 1 ? 'test' : 'tests'}`);
          onClose();
        },
        onError: (e) => toast.error(e.message),
      }
    );
  };

  return (
    <Modal onClose={onClose} className={styles.bulk} closeOnEscape={!create.isPending}>
      <ModalHeader title="Schedule several live tests" onClose={onClose} />
      <div className={styles.bulkBody}>
        <FormField label="Live test series" htmlFor="b-series">
          <Select id="b-series" value={seriesId} onChange={(e) => pickSeries(e.target.value)}>
            {series.map((s) => (
              <option key={s._id} value={s._id}>
                {`${s.title}${s.isPublished ? '' : ' (draft)'}`}
              </option>
            ))}
          </Select>
        </FormField>

        <fieldset className={styles.bulkTests}>
          <legend className={styles.bulkLegend}>Tests to hold live, ticked in the order they&apos;re held</legend>
          {usable.length ? (
            usable.map(({ _id: id }) => (
              <label key={id} className={styles.bulkCheck}>
                <input type="checkbox" checked={picked.includes(id)} onChange={() => toggle(id)} />
                {picked.includes(id) && <span className={styles.bulkOrder}>{picked.indexOf(id) + 1}</span>}
                <span>
                  {byId.get(id)?.title}
                  {scheduled.has(id) && <span className={styles.secondary}> · already in this live series</span>}
                  {!byId.get(id)?.isPublished && <span className={styles.secondary}> · draft (answers stay private)</span>}
                </span>
              </label>
            ))
          ) : (
            <p className={styles.secondary}>No mock test has questions yet.</p>
          )}
        </fieldset>

        <div className={styles.bulkRow}>
          <FormField label="First one starts (your local time)" htmlFor="b-first">
            <Input id="b-first" type="datetime-local" value={first} onChange={(e) => setFirst(e.target.value)} />
          </FormField>
          <FormField label="Then one every … days" htmlFor="b-every">
            <Input id="b-every" type="number" min={1} max={60} value={everyDays} onChange={(e) => setEveryDays(Math.min(60, Math.max(1, Math.round(Number(e.target.value) || 1))))} />
          </FormField>
        </div>
        <div className={styles.bulkRow}>
          <FormField label="Titles" htmlFor="b-prefix" hint={`"${prefix.trim()} ${firstNumber}", "${prefix.trim()} ${firstNumber + 1}", …`}>
            <Input id="b-prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} />
          </FormField>
          <FormField label="Numbering starts at" htmlFor="b-num">
            <Input id="b-num" type="number" min={1} value={firstNumber} onChange={(e) => setFirstNumber(Math.max(1, Math.round(Number(e.target.value) || 1)))} />
          </FormField>
          <FormField label="Entry closes after (min)" htmlFor="b-entry">
            <Input id="b-entry" type="number" min={1} max={180} value={entryMinutes} onChange={(e) => setEntryMinutes(Math.min(180, Math.max(1, Math.round(Number(e.target.value) || 15))))} />
          </FormField>
        </div>
        <label className={styles.bulkToggle}>
          <Toggle checked={seriesOnly} onChange={setSeriesOnly} aria-label="Only the series' students" />
          <span>Only buyers of the live series can join (off: free for everyone)</span>
        </label>
        <label className={styles.bulkToggle}>
          <Toggle checked={publish} onChange={setPublish} aria-label="Publish now" />
          <span>Publish now (shown on the live series&apos; page once the series is published)</span>
        </label>

        {ordered.length > 0 && !Number.isNaN(firstMs) && (
          <div>
            <p className={styles.bulkLegend}>The schedule</p>
            <ol className={styles.bulkPlan}>
              {ordered.map((id, i) => (
                <li key={id}>
                  <strong>{`${prefix.trim()} ${firstNumber + i}`}</strong>
                  <span className={styles.secondary}>{` · ${when(firstMs + i * everyDays * DAY_MS)} · ${byId.get(id)?.title}`}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className={styles.bulkFooter}>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={create.isPending || !ordered.length || Number.isNaN(firstMs)}>
          {create.isPending ? 'Scheduling…' : `Schedule ${ordered.length || ''} live ${ordered.length === 1 ? 'test' : 'tests'}`}
        </Button>
      </div>
    </Modal>
  );
}
