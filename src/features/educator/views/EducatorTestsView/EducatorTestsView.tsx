'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { newSection, useCreateMockTest, useEducatorTests, type MockTestSummary } from '@/features/tests';
import { educatorTestStatus } from '@/features/educator/lib/testStatus';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './EducatorTestsView.module.css';

// The educator's mock tests: start one (a draft with one section), then write its questions in the
// editor and submit it. An admin reviews it, puts it in a test series and publishes it.
export default function EducatorTestsView() {
  const testsQuery = useEducatorTests();
  return (
    <QueryState queries={[testsQuery]}>
      {(tests) => (
        <div className={styles.page}>
          <p className={styles.lead}>
            Write a test, section by section, with its marking scheme. Submit it when it&apos;s ready: an admin reviews it, decides which test series sells it, and
            publishes it.
          </p>
          <NewTest />
          <h2 className={styles.heading}>{`Your tests (${tests.length})`}</h2>
          {tests.length ? (
            <ul className={styles.list}>
              {tests.map((test) => (
                <TestRow key={test._id} test={test} />
              ))}
            </ul>
          ) : (
            <p className={styles.lead}>No tests yet.</p>
          )}
        </div>
      )}
    </QueryState>
  );
}

function NewTest() {
  const router = useRouter();
  const toast = useToast();
  const create = useCreateMockTest();
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(60);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { title: title.trim(), durationMinutes: minutes, sections: [newSection('Section 1')] },
      { onSuccess: (test) => router.push(`/educator/tests/${test._id}`), onError: (error) => toast.error(error.message) }
    );
  };
  return (
    <Card as="form" padding="md" onSubmit={submit} className={styles.newTest}>
      <FormField label="New test title" htmlFor="new-title" className={styles.grow}>
        <Input id="new-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. UGC NET Economics Paper 2 – Mock 3" maxLength={200} required />
      </FormField>
      <FormField label="Minutes" htmlFor="new-minutes">
        <Input id="new-minutes" type="number" min={1} max={600} value={minutes} onChange={(e) => setMinutes(Math.round(Number(e.target.value)))} required className={styles.minutes} />
      </FormField>
      <Button type="submit" disabled={create.isPending || !title.trim()}>
        {create.isPending ? 'Creating…' : 'Start writing'}
      </Button>
    </Card>
  );
}

function TestRow({ test }: { test: MockTestSummary }) {
  const status = educatorTestStatus(test);
  return (
    <li className={styles.row}>
      <div className={styles.body}>
        <Badge tone={status.tone}>{status.label}</Badge>
        <Link href={`/educator/tests/${test._id}`} className={styles.title}>
          {test.title}
        </Link>
        <p className={styles.meta}>
          {`${test.questionCount} question${test.questionCount === 1 ? '' : 's'} · ${test.totalMarks} marks · ${test.durationMinutes} min${test.isPublished ? ` · ${test.attemptCount ?? 0} attempt${test.attemptCount === 1 ? '' : 's'}` : ''}`}
        </p>
        {test.review?.status === 'returned' && test.review.note && <p className={styles.note}>{`Admin’s note: ${test.review.note}`}</p>}
      </div>
      <div className={styles.links}>
        <Link href={`/educator/tests/${test._id}`} className={styles.link}>
          {test.isPublished ? 'Open' : test.review?.status === 'submitted' ? 'View' : 'Edit'}
        </Link>
        {test.isPublished && (
          <Link href={`/educator/tests/${test._id}/results`} className={styles.link}>
            Results
          </Link>
        )}
      </div>
    </li>
  );
}
