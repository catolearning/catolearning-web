'use client';

import DuplicateMockTestButton from '@/features/tests/components/DuplicateMockTestButton';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import ImportModal from '@/features/tests/components/ImportModal';
import QuestionDrawer from '@/features/tests/components/QuestionDrawer';
import QuestionList from '@/features/tests/components/QuestionList';
import { hasMarkup } from '@/features/tests/components/RichText';
import { OPTION_LETTERS } from '@/features/tests/lib/sections';
import FilterBar, { useListSearch, type ListFilter } from '@/shared/data-table/FilterBar';
import SectionsEditor from '@/features/tests/components/SectionsEditor';
import { seriesItems } from '@/features/tests/lib/series';
import {
  useAdminMockTest,
  useDeleteMockTest,
  useMockTests,
  useTestSeriesList,
  useDeleteQuestion,
  useImportQuestions,
  useReorderQuestions,
  useSaveQuestion,
  useUpdateMockTest,
  useReviewTest,
  useReviseTest,
  useSubmitTest,
  useWithdrawTest,
} from '@/features/tests/queries/mockTests';
import Modal from '@/shared/ui/Modal';
import { formatDate } from '@/shared/lib/format';
import type { AdminMockTest, AdminQuestion, MockTestInput, QuestionInput } from '@/features/tests/types';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import FormField from '@/shared/ui/FormField';
import { IconPlus, IconUpload } from '@/shared/ui/icons';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import { useEducators } from '@/features/people';
import Textarea from '@/shared/ui/Textarea';
import { useCourses } from '@/features/courses';
import { useToast } from '@/shared/ui/Toast';
import styles from './MockTestEditorView.module.css';
import { useUndoDelete } from '@/features/bin';

const errorText = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

function DetailsForm({ test, onSave, isSaving }: { test: AdminMockTest; onSave: (input: Partial<MockTestInput>) => Promise<unknown>; isSaving: boolean }) {
  const [form, setForm] = useState({
    title: test.title,
    durationMinutes: test.durationMinutes,
    description: test.description,
    instructions: test.instructions,
  });
  const dirty = form.title !== test.title || form.durationMinutes !== test.durationMinutes || form.description !== test.description || form.instructions !== test.instructions;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(form);
  };
  return (
    <form onSubmit={submit} className={styles.details}>
      <div className={styles.row}>
        <FormField label="Title" htmlFor="t-title" className={styles.grow}>
          <Input id="t-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </FormField>
        <FormField label="Duration (minutes)" htmlFor="t-duration">
          <Input
            id="t-duration"
            type="number"
            min={1}
            max={600}
            value={form.durationMinutes}
            onChange={(e) => setForm({ ...form, durationMinutes: Math.round(Number(e.target.value)) })}
            required
            className={styles.duration}
          />
        </FormField>
      </div>
      <FormField label="Short description" htmlFor="t-description">
        <Textarea id="t-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
      </FormField>
      <FormField label="Instructions" htmlFor="t-instructions" hint="Shown before the student starts. One point per line.">
        <Textarea id="t-instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} rows={5} />
      </FormField>
      {dirty && (
        <div className={styles.formActions}>
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save details'}
          </Button>
        </div>
      )}
    </form>
  );
}

// The exam it's grouped under on the mock tests page, and the series it's sold in (set up under Test Series).
function ExamForm({ test, onSave, isSaving, showSeries = true }: { test: AdminMockTest; onSave: (input: Partial<MockTestInput>) => Promise<unknown>; isSaving: boolean; showSeries?: boolean }) {
  const exams = [...new Set((useMockTests().data ?? []).map((t) => t.exam).filter(Boolean))].sort();
  const series = (useTestSeriesList().data ?? []).filter((s) => seriesItems(s.content).some((i) => i.testId === test._id));
  const [exam, setExam] = useState(test.exam);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ exam: exam.trim() });
  };
  return (
    <form onSubmit={submit} className={styles.details}>
      <FormField label="Exam" htmlFor="t-exam" hint="Tests are grouped by this on the mock tests page.">
        <Input id="t-exam" list="t-exams" value={exam} onChange={(e) => setExam(e.target.value)} maxLength={80} placeholder="e.g. UGC NET Economics" />
        <datalist id="t-exams">
          {exams.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </FormField>
      {showSeries && (
        <div>
          <p className={styles.legend}>Test series</p>
          {series.length ? (
            <ul className={styles.seriesList}>
              {series.map((s) => {
                const free = seriesItems(s.content).some((i) => i.testId === test._id && i.isPreviewFree);
                return (
                  <li key={s._id}>
                    <Link href={`/admin/test-series/${s._id}`} className={styles.seriesLink}>
                      {s.title}
                    </Link>
                    {` · ${s.isPublished ? 'published' : 'draft'}${free ? ' · free preview' : ''}`}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.legendHint}>In no series, so it&apos;s free for every signed-in student. Add it to a series under Test Series to sell it.</p>
          )}
        </div>
      )}
      {exam.trim() !== test.exam && (
        <div className={styles.formActions}>
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      )}
    </form>
  );
}

// Who besides admins may edit the test: an educator gets it in their panel (Mock tests), edits it while
// it's a draft and proposes changes once it's published, always through review; publishing stays here.
function EducatorForm({ test, onSave, isSaving }: { test: AdminMockTest; onSave: (input: Partial<MockTestInput>) => Promise<unknown>; isSaving: boolean }) {
  const educators = useEducators().data ?? [];
  const current = test.educator?._id ?? '';
  const [educatorId, setEducatorId] = useState(current);
  // Their pending working copy belongs to them, so it has to be settled before the test changes hands.
  const locked = Boolean(test.revision);
  const chosen = educators.find((e) => e._id === educatorId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ educatorId: educatorId || null });
  };
  return (
    <form onSubmit={submit} className={styles.details}>
      <FormField
        label="Educator"
        htmlFor="t-educator"
        hint={
          locked
            ? `${test.educator?.name ?? 'The educator'} has proposed changes to this test. Apply them or send them back before choosing someone else.`
            : 'They can edit this test from their educator panel and submit it for your review. Only admins publish.'
        }
      >
        <Select id="t-educator" value={educatorId} onChange={(e) => setEducatorId(e.target.value)} disabled={locked}>
          <option value="">None (admins only)</option>
          {educators.map((e) => (
            <option key={e._id} value={e._id}>
              {e.account ? e.name : `${e.name} (no sign-in email yet)`}
            </option>
          ))}
        </Select>
      </FormField>
      {chosen && !chosen.account && (
        <p className={styles.legendHint}>Give {chosen.name} a sign-in email on the Educators page so they can open their panel.</p>
      )}
      {educatorId !== current && (
        <div className={styles.formActions}>
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      )}
    </form>
  );
}

// The course a student is offered on the result screen. A coupon is checked at checkout, like any other.
function CourseOfferForm({ test, onSave, isSaving }: { test: AdminMockTest; onSave: (input: Partial<MockTestInput>) => Promise<unknown>; isSaving: boolean }) {
  const coursesQuery = useCourses();
  const [courseId, setCourseId] = useState(test.courseId ?? '');
  const [couponCode, setCouponCode] = useState(test.couponCode ?? '');
  const dirty = courseId !== (test.courseId ?? '') || couponCode.trim().toUpperCase() !== (test.couponCode ?? '');
  const courses = (coursesQuery.data ?? []).filter((c) => c.isPublished || c._id === test.courseId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ courseId: courseId || null, couponCode: courseId ? couponCode.trim() || null : null });
  };
  return (
    <form onSubmit={submit} className={styles.details}>
      <div className={styles.row}>
        <FormField label="Course to recommend" htmlFor="t-course" className={styles.grow} hint="Shown with the student's score when they submit.">
          <Select id="t-course" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">None</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseTitle}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Coupon code (optional)" htmlFor="t-coupon" hint="Filled in at checkout. Create it under Coupons.">
          <Input id="t-coupon" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} disabled={!courseId} maxLength={30} />
        </FormField>
      </div>
      {dirty && (
        <div className={styles.formActions}>
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      )}
    </form>
  );
}

const questionFilters = (test: AdminMockTest): ListFilter<AdminQuestion>[] => [
  ...(test.sections.length > 1
    ? [{ id: 'section', label: 'All sections', options: test.sections.map((s) => ({ value: s.id, label: s.title })), test: (q: AdminQuestion, v: string) => q.sectionId === v }]
    : []),
  {
    id: 'check',
    label: 'All questions',
    options: [
      { value: 'figure', label: 'Says [FIGURE NEEDED]' },
      { value: 'noExplanation', label: 'No explanation' },
      { value: 'image', label: 'Has an image' },
      { value: 'maths', label: 'Has a table or math' },
    ],
    test: (q, v) =>
      v === 'figure'
        ? q.text.includes('[FIGURE NEEDED]') && !q.imageUrl
        : v === 'noExplanation'
          ? !q.explanation.trim()
          : v === 'image'
            ? Boolean(q.imageUrl)
            : [q.text, ...q.options, q.explanation].some(hasMarkup),
  },
  {
    id: 'answer',
    label: 'Any answer',
    options: OPTION_LETTERS.map((letter, i) => ({ value: String(i), label: `Answer ${letter}` })),
    test: (q, v) => q.correctIndex === Number(v),
  },
];

type Scope = 'admin' | 'educator';

function Editor({ test, scope }: { test: AdminMockTest; scope: Scope }) {
  const isEducator = scope === 'educator';
  const listPath = isEducator ? '/educator/tests' : '/admin/mock-tests';
  const submitTest = useSubmitTest();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const updateTest = useUpdateMockTest();
  const saveQuestion = useSaveQuestion();
  const deleteQuestion = useDeleteQuestion();
  const reorder = useReorderQuestions(test._id);
  const importQuestions = useImportQuestions();
  const [drawer, setDrawer] = useState<{ question: AdminQuestion | null; sectionId: string } | null>(null);
  const [deleting, setDeleting] = useState<AdminQuestion | null>(null);
  const [importing, setImporting] = useState(false);
  const [deletingTest, setDeletingTest] = useState(false);
  const deleteTest = useDeleteMockTest();
  const router = useRouter();

  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    try {
      await action();
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(errorText(error, failure));
      return false;
    }
  };

  const saveTest = (input: Partial<MockTestInput>, success = 'Test saved') => run(() => updateTest.mutateAsync({ id: test._id, input }), success, "Couldn't save the test");

  const handleSaveQuestion = async (input: QuestionInput) => {
    const ok = await run(
      () => saveQuestion.mutateAsync({ testId: test._id, questionId: drawer?.question?._id, input }),
      drawer?.question ? 'Question updated' : 'Question added',
      "Couldn't save the question",
    );
    if (ok) setDrawer(null);
  };

  const handleReorder = (sectionId: string, ids: string[]) => {
    // The whole test's order goes to the server; only this section changed.
    const order = test.sections.flatMap((s) =>
      s.id === sectionId ? ids.map((id) => ({ id, sectionId })) : test.questions.filter((q) => q.sectionId === s.id).map((q) => ({ id: q._id, sectionId: s.id })),
    );
    reorder.mutate(order, { onError: (error) => toast.error(errorText(error, "Couldn't reorder")) });
  };

  // Questions are numbered through the whole test, as in the exam.
  const groups = test.sections.map((section) => ({ section, questions: test.questions.filter((q) => q.sectionId === section.id) }));
  const startAts = groups.map((_, i) => 1 + groups.slice(0, i).reduce((n, g) => n + g.questions.length, 0));
  const numberOf = new Map(groups.flatMap((g) => g.questions).map((q, i) => [q._id, i + 1]));
  const list = useListSearch(test.questions, {
    searchText: (q) => [q.text, ...q.options, q.explanation].join(' '),
    filters: questionFilters(test),
  });
  // Search results are listed in exam order with their real numbers; dragging
  // is off until the search is cleared, since a partial list can't be reordered.
  const matches = [...list.filtered].sort((a, b) => (numberOf.get(a._id) ?? 0) - (numberOf.get(b._id) ?? 0));

  return (
    <div className={styles.page}>
      <Link href={listPath} className={styles.back}>
        {isEducator ? '← Your mock tests' : '← All mock tests'}
      </Link>

      <ReviewNotes test={test} scope={scope} />

      <header className={styles.header}>
        <div className={styles.headline}>
          <h1 className={styles.title}>{test.title}</h1>
          <p className={styles.meta}>
            <Badge tone={test.isPublished ? 'success' : test.revisionOf ? 'info' : 'neutral'}>{test.isPublished ? 'Published' : test.revisionOf ? 'Proposed changes' : 'Draft'}</Badge>
            <span>
              {test.questionCount} questions · {test.totalMarks} marks · {test.durationMinutes} min
            </span>
          </p>
        </div>
        {isEducator ? (
          <div className={styles.headerActions}>
            <Button
              size="sm"
              disabled={submitTest.isPending}
              onClick={() => run(() => submitTest.mutateAsync(test._id), 'Sent for review. You’ll see the admin’s reply here.', "Couldn't submit the test")}
            >
              Submit for review
            </Button>
            <Button size="sm" variant="danger" onClick={() => setDeletingTest(true)} disabled={deleteTest.isPending}>
              {test.revisionOf ? 'Discard changes' : 'Delete draft'}
            </Button>
          </div>
        ) : (
          <div className={styles.headerActions}>
            <Button variant="secondary" size="sm" href={`/admin/mock-tests/${test._id}/attempts`}>
              Attempts ({test.attemptCount ?? 0})
            </Button>
            {test.isPublished && (
              <Button variant="secondary" size="sm" href={`/mock-tests/${test.slug}`}>
                View as student
              </Button>
            )}
            {/* Proposed changes are a working copy of another test; that test is the one to duplicate. */}
            {!test.revisionOf && <DuplicateMockTestButton testId={test._id} className={styles.duplicate} />}
            {/* Proposed changes are applied to their test from the review panel, never published themselves. */}
            {!test.revisionOf && (
              <Button
                size="sm"
                variant={test.isPublished ? 'secondary' : 'primary'}
                disabled={updateTest.isPending}
                onClick={() => saveTest({ isPublished: !test.isPublished }, test.isPublished ? 'Test unpublished' : 'Test published')}
              >
                {test.isPublished ? 'Unpublish' : 'Publish'}
              </Button>
            )}
            <Button size="sm" variant="danger" onClick={() => setDeletingTest(true)} disabled={deleteTest.isPending}>
              Delete test
            </Button>
          </div>
        )}
      </header>

      {!!test.attemptCount && (
        <p className={styles.warning}>
          {`${test.attemptCount} ${test.attemptCount === 1 ? 'attempt has' : 'attempts have'} been made. Scores are kept as they were graded, so editing questions or marks now won't change past results.`}
        </p>
      )}

      <Card padding="md">
        <h2 className={styles.cardTitle}>Details</h2>
        <DetailsForm key={`${test.title}|${test.durationMinutes}|${test.description}|${test.instructions}`} test={test} onSave={saveTest} isSaving={updateTest.isPending} />
      </Card>

      <Card padding="md">
        <h2 className={styles.cardTitle}>{isEducator ? 'Exam' : 'Exam and series'}</h2>
        <ExamForm key={test.exam} test={test} onSave={saveTest} isSaving={updateTest.isPending} showSeries={!isEducator} />
      </Card>

      {/* Proposed changes keep the original test's educator; it's chosen on that test. */}
      {!isEducator && !test.revisionOf && (
        <Card padding="md">
          <h2 className={styles.cardTitle}>Educator</h2>
          <EducatorForm key={test.educator?._id ?? ''} test={test} onSave={saveTest} isSaving={updateTest.isPending} />
        </Card>
      )}

      {/* Which course to offer with the score, and its coupon, is the admins' to decide. */}
      {!isEducator && (
        <Card padding="md">
          <h2 className={styles.cardTitle}>After the test</h2>
          <CourseOfferForm key={`${test.courseId}|${test.couponCode}`} test={test} onSave={saveTest} isSaving={updateTest.isPending} />
        </Card>
      )}

      <Card padding="md">
        <h2 className={styles.cardTitle}>Sections and marking</h2>
        <SectionsEditor
          key={JSON.stringify(test.sections)}
          testId={test._id}
          sections={test.sections}
          isSaving={updateTest.isPending}
          onSave={(sections) => saveTest({ sections }, 'Sections saved')}
        />
      </Card>

      <Card padding="md">
        <div className={styles.questionsHeader}>
          <h2 className={styles.cardTitle}>Questions</h2>
          <Button variant="secondary" size="sm" onClick={() => setImporting(true)}>
            <IconUpload /> Import questions
          </Button>
        </div>
        {!test.sections.length && <p className={styles.empty}>Add a section first.</p>}
        {test.questions.length > 1 && <FilterBar state={list} placeholder="Search question, option or explanation text…" />}
        {list.isFiltering &&
          (matches.length ? (
            <QuestionList
              questions={matches}
              startAt={1}
              numbers={matches.map((q) => numberOf.get(q._id) ?? 0)}
              onEdit={(question) => setDrawer({ question, sectionId: question.sectionId })}
              onDelete={setDeleting}
            />
          ) : (
            <p className={styles.empty}>No questions match. Try other words or clear the filters.</p>
          ))}
        {!list.isFiltering && groups.map(({ section, questions }, i) => {
          const startAt = startAts[i];
          return (
            <section key={section.id} className={styles.section}>
              <h3 className={styles.sectionTitle}>
                {section.title}
                <span className={styles.sectionMeta}>
                  {questions.length} questions · {section.marksPerQuestion} marks each
                  {section.negativeMarks ? ` · −${section.negativeMarks} per wrong answer` : ''}
                </span>
              </h3>
              {questions.length ? (
                <QuestionList
                  questions={questions}
                  startAt={startAt}
                  onEdit={(question) => setDrawer({ question, sectionId: section.id })}
                  onDelete={setDeleting}
                  onReorder={(ids) => handleReorder(section.id, ids)}
                />
              ) : (
                <p className={styles.empty}>No questions in this section yet.</p>
              )}
              <Button variant="dashed" size="sm" onClick={() => setDrawer({ question: null, sectionId: section.id })} className={styles.add}>
                <IconPlus /> Add question
              </Button>
            </section>
          );
        })}
      </Card>

      {drawer && (
        <QuestionDrawer
          key={drawer.question?._id ?? `new-${drawer.sectionId}`}
          sections={test.sections}
          question={drawer.question}
          defaultSectionId={drawer.sectionId}
          isSaving={saveQuestion.isPending}
          onSave={handleSaveQuestion}
          onClose={() => setDrawer(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this question?"
          message={deleting.text.slice(0, 160) || 'This image question will be removed.'}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const question = deleting;
            setDeleting(null);
            try {
              const receipt = await deleteQuestion.mutateAsync({ testId: test._id, questionId: question._id });
              // Restoring from the Bin is the admins'; an educator just sees it go.
              if (isEducator) toast.success('Question deleted');
              else undoDelete(receipt, 'Question deleted');
            } catch (error) {
              toast.error(errorText(error, "Couldn't delete the question"));
            }
          }}
        />
      )}

      {deletingTest && (
        <ConfirmDialog
          title={test.attemptCount ? 'Delete this test and its results?' : 'Delete this test?'}
          message={
            test.attemptCount
              ? `${test.attemptCount} attempt${test.attemptCount === 1 ? ' has' : 's have'} been made on this test. Deleting it removes those students' scores, answer reviews and the leaderboard along with it. It stays in the Bin for 7 days, where you can restore it with everything. To keep it live instead, unpublish it.`
              : 'It moves to the Bin with its questions, where you can restore it for 7 days.'
          }
          confirmLabel={test.attemptCount ? 'Delete anyway' : 'Delete'}
          onCancel={() => setDeletingTest(false)}
          onConfirm={async () => {
            setDeletingTest(false);
            try {
              const result = await deleteTest.mutateAsync({ id: test._id, force: Boolean(test.attemptCount) });
              router.push(listPath);
              if (isEducator) toast.success(test.revisionOf ? 'Changes discarded' : 'Draft deleted');
              else undoDelete(result, 'Test deleted');
            } catch (error) {
              toast.error(errorText(error, "Couldn't delete the test"));
            }
          }}
        />
      )}

      {importing && (
        <ImportModal
          isImporting={importQuestions.isPending}
          onImport={async (file) => {
            try {
              const result = await importQuestions.mutateAsync({ testId: test._id, file });
              if (result.imported) toast.success(`Imported ${result.imported} question(s)`);
              return result;
            } catch (error) {
              return { imported: 0, errors: [{ row: 0, message: errorText(error, "Couldn't import the file") }] };
            }
          }}
          onClose={() => setImporting(false)}
        />
      )}
    </div>
  );
}

// Editor for one mock test: details, sections with their marking scheme, and the questions (typed in,
// or imported from a JSON or CSV file). Admins use it in the panel; educators (scope 'educator') for
// their own drafts and proposed changes, without publishing, attempts, series or the course offer.
// An educator's published test, or one waiting for review, opens on a short panel instead.
export default function MockTestEditorView({ testId, scope = 'admin' }: { testId: string; scope?: Scope }) {
  const testQuery = useAdminMockTest(testId);
  return (
    <QueryState queries={[testQuery]}>
      {(test) =>
        scope === 'educator' && (test.isPublished || test.review?.status === 'submitted') ? <EducatorStatus test={test} /> : <Editor test={test} scope={scope} />
      }
    </QueryState>
  );
}

// An educator's test they can't edit right now: published (they propose changes in a copy) or waiting for review.
function EducatorStatus({ test }: { test: AdminMockTest }) {
  const toast = useToast();
  const router = useRouter();
  const revise = useReviseTest();
  const withdraw = useWithdrawTest();
  const waiting = test.review?.status === 'submitted';
  return (
    <div className={styles.page}>
      <Link href="/educator/tests" className={styles.back}>
        ← Your mock tests
      </Link>
      <Card padding="md" className={styles.statusCard}>
        <Badge tone={waiting ? 'info' : 'success'}>{waiting ? (test.revisionOf ? 'Changes in review' : 'In review') : 'Published'}</Badge>
        <h1 className={styles.title}>{test.title}</h1>
        <p className={styles.meta}>
          {test.questionCount} questions · {test.totalMarks} marks · {test.durationMinutes} min
        </p>
        {waiting ? (
          <>
            <p>{`Sent for review${test.review?.at ? ` on ${formatDate(test.review.at)}` : ''}. An admin checks it and ${test.revisionOf ? 'puts your changes live' : 'publishes it'}, or sends it back with a note. You can’t change it while it waits.`}</p>
            <div className={styles.headerActions}>
              <Button variant="secondary" disabled={withdraw.isPending} onClick={() => withdraw.mutate(test._id, { onSuccess: () => toast.success('Withdrawn. You can edit it again.'), onError: (e) => toast.error(e.message) })}>
                Withdraw from review
              </Button>
            </div>
          </>
        ) : (
          <>
            <p>
              Students are taking this test. To change it, make your changes in a copy: students keep this version until an admin reviews and applies them.
              Past scores never change.
            </p>
            <div className={styles.headerActions}>
              <Button
                disabled={revise.isPending}
                onClick={() =>
                  revise.mutate(test._id, {
                    onSuccess: ({ _id }) => router.push(`/educator/tests/${_id}`),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                {test.revision ? 'Continue your changes' : 'Make changes'}
              </Button>
              <Button variant="secondary" href={`/educator/tests/${test._id}/results`}>
                Results
              </Button>
              <Button variant="secondary" href={`/mock-tests/${test.slug}`}>
                View as student
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// What the review says: an admin's note to the educator, or, for an admin, an educator's submission to act on.
function ReviewNotes({ test, scope }: { test: AdminMockTest; scope: Scope }) {
  const toast = useToast();
  const router = useRouter();
  const review = useReviewTest();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState('');
  const status = test.review?.status ?? 'none';
  const who = test.educator?.name ?? 'The educator';
  const when = test.review?.at ? ` on ${formatDate(test.review.at)}` : '';

  return (
    <>
      {test.revisionOf && (
        <p className={styles.notice}>
          {scope === 'educator'
            ? `These are your proposed changes to “${test.revisionOf.title}”. Students keep the published version until an admin applies them.`
            : `${who}’s proposed changes to “${test.revisionOf.title}”. Students see the published version until you apply these.`}
        </p>
      )}
      {status === 'returned' && (
        <div className={styles.reviewPanel}>
          <p className={styles.reviewTitle}>{scope === 'educator' ? `An admin sent this back${when}:` : `Sent back to ${who}${when}:`}</p>
          <p className={styles.reviewNote}>{test.review?.note}</p>
          {scope === 'educator' && <p>Make the changes, then submit it again.</p>}
        </div>
      )}
      {scope === 'admin' && status === 'submitted' && (
        <div className={styles.reviewPanel}>
          <p className={styles.reviewTitle}>{`${who} submitted ${test.revisionOf ? 'these changes' : 'this test'} for review${when}`}</p>
          <p>
            {test.revisionOf
              ? 'Check the questions below, then apply them to the published test (past scores stay as they were), or send them back with a note.'
              : 'Check the questions, add it to a test series if it should be sold, then publish it. Or send it back with a note.'}
          </p>
          <div className={styles.headerActions}>
            {test.revisionOf && (
              <Button
                size="sm"
                disabled={review.isPending}
                onClick={() =>
                  review.mutate(
                    { id: test._id, input: { action: 'apply' } },
                    { onSuccess: ({ _id }) => (toast.success('The changes are live'), router.push(`/admin/mock-tests/${_id}`)), onError: (e) => toast.error(e.message) }
                  )
                }
              >
                Apply changes
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => setReturning(true)} disabled={review.isPending}>
              Send back with a note
            </Button>
          </div>
        </div>
      )}
      {returning && (
        <Modal onClose={() => setReturning(false)} className={styles.modal}>
          <h2 className={styles.cardTitle}>{`Send back to ${who}`}</h2>
          <p className={styles.meta}>Say what to change. They see your note above their editor.</p>
          <Textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} autoFocus maxLength={2000} aria-label="Note to the educator" />
          <div className={styles.headerActions}>
            <Button
              disabled={!note.trim() || review.isPending}
              onClick={() =>
                review.mutate(
                  { id: test._id, input: { action: 'return', note } },
                  { onSuccess: () => (setReturning(false), toast.success(`Sent back to ${who}`)), onError: (e) => toast.error(e.message) }
                )
              }
            >
              Send back
            </Button>
            <Button variant="ghost" onClick={() => setReturning(false)}>
              Cancel
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
