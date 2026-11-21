'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isNotFound } from '@/api/errors';
import { useCourses, type ListedCourse } from '@/features/courses';
import { useImageUpload } from '@/features/media';
import { seriesItems, seriesPrice, SERIES_THUMBNAIL } from '@/features/tests/lib/series';
import { useMockTests, useTestSeries, useUpdateTestSeries } from '@/features/tests/queries/mockTests';
import type { MockTestSummary, SeriesContentInput, TestSeries, TestSeriesInput } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { formatDurationShort, formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import FormField from '@/shared/ui/FormField';
import { IconCheck, IconChevronDown, IconChevronUp, IconPlus, IconTrash } from '@/shared/ui/icons';
import ImageField from '@/shared/ui/ImageField';
import ThumbnailDesigner, { NamedThumbnails } from '@/shared/ui/ThumbnailDesigner';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import QueryState from '@/shared/ui/QueryState';
import SearchInput from '@/shared/ui/SearchInput';
import Toggle from '@/shared/ui/Toggle';
import { useToast } from '@/shared/ui/Toast';
import styles from './TestSeriesEditorView.module.css';
import { LAYER } from '@/shared/lib/layers';

// The editor (TipTap, ~125 KB) loads only on this page, client-side.
const RichTextEditor = dynamic(() => import('@/shared/ui/RichTextEditor'), { ssr: false, loading: () => <div className={styles.editorLoading} /> });

type Draft = Required<Omit<TestSeriesInput, 'content'>> & { content: SeriesContentInput };
type Section = SeriesContentInput[number];
type Subsection = Section['subsections'][number];

// One click starts a section with a common name; the admin can rename it.
const SECTION_IDEAS = ['Previous year papers', 'Model papers', 'Unit-wise tests', 'Full-length mock tests'];

const newId = () => Math.random().toString(36).slice(2, 10);
const draftOf = (s: TestSeries): Draft => ({
  title: s.title,
  slug: s.slug,
  description: s.description,
  exam: s.exam,
  thumbnail: s.thumbnail,
  price: s.price,
  discount: s.discount,
  courseIds: s.courseIds,
  isPublished: s.isPublished,
  content: s.content.map((sec) => ({
    sectionId: sec.sectionId,
    title: sec.title,
    subsections: sec.subsections.map((sub) => ({ subsectionId: sub.subsectionId, title: sub.title, items: sub.items.map(({ testId, isPreviewFree }) => ({ testId, isPreviewFree })) })),
  })),
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Moves the item at `index` one place up (-1) or down (+1). */
function move<T>(list: T[], index: number, by: -1 | 1) {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

// What the server would refuse, worded for the admin, checked before sending so
// the empty field can be pointed at instead of a toast about "content.0.subsections.1".
function saveProblems(draft: Draft, byId: Map<string, MockTestSummary>) {
  const problems: string[] = [];
  if (!draft.title.trim()) problems.push('Give the series a title.');
  if (!(draft.price > 0)) problems.push('Set a price above ₹0.');
  draft.content.forEach((sec, s) => {
    if (!sec.title.trim()) problems.push(`Name section ${s + 1}.`);
    sec.subsections.forEach((sub, k) => {
      if (!sub.title.trim()) problems.push(`Name sub-section ${k + 1} in “${sec.title.trim() || `section ${s + 1}`}”.`);
      if (sub.items.some((i) => !byId.has(i.testId))) problems.push(`Remove the deleted test from “${sub.title.trim() || `sub-section ${k + 1}`}”.`);
    });
  });
  return problems;
}

// What publishing needs (required) and what makes the page sell (recommended).
function publishChecklist(draft: Draft, byId: Map<string, MockTestSummary>) {
  const items = seriesItems(draft.content);
  return [
    { label: 'A title', done: Boolean(draft.title.trim()), required: true },
    { label: 'A price', done: draft.price > 0, required: true },
    { label: 'At least one published test', done: items.some((i) => byId.get(i.testId)?.isPublished), required: true },
    { label: 'A free preview test, so students can try before buying', done: items.some((i) => i.isPreviewFree), required: false },
    { label: 'A thumbnail', done: Boolean(draft.thumbnail), required: false },
    { label: 'A description', done: Boolean(draft.description.replace(/<[^>]*>/g, '').trim()), required: false },
  ];
}

function MoveButtons({ index, length, onMove, onRemove, label }: { index: number; length: number; onMove: (by: -1 | 1) => void; onRemove: () => void; label: string }) {
  return (
    <span className={styles.rowActions}>
      <button type="button" className={styles.iconButton} onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`}>
        <IconChevronUp />
      </button>
      <button type="button" className={styles.iconButton} onClick={() => onMove(1)} disabled={index === length - 1} aria-label={`Move ${label} down`}>
        <IconChevronDown />
      </button>
      <button type="button" className={cx(styles.iconButton, styles.removeButton)} onClick={onRemove} aria-label={`Remove ${label}`} title={`Remove ${label}`}>
        <IconTrash />
      </button>
    </span>
  );
}

// Tick several tests and add them in one go. The series' own exam comes first,
// and each test says where else in this series it already is.
function TestPicker({
  tests,
  exam,
  target,
  here,
  placedIn,
  onAdd,
  onClose,
}: {
  tests: MockTestSummary[];
  exam: string;
  target: string;
  here: Set<string>;
  placedIn: Map<string, string[]>;
  onAdd: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = tests
    .filter((t) => !here.has(t._id))
    .filter((t) => words.every((w) => `${t.title} ${t.exam}`.toLowerCase().includes(w)))
    .sort((a, b) => Number(b.exam === exam) - Number(a.exam === exam) || Number(b.isPublished) - Number(a.isPublished) || a.title.localeCompare(b.title));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Modal onClose={onClose} zIndex={LAYER.picker} className={styles.picker}>
      <ModalHeader title={`Add tests to “${target}”`} onClose={onClose} />
      <div className={styles.pickerSearch}>
        <SearchInput value={query} onChange={setQuery} placeholder="Search tests by name or exam" clearable autoFocus />
      </div>
      <div className={styles.pickerList}>
        {!shown.length && (
          <p className={styles.pickerEmpty}>
            {here.size && !words.length ? 'Every test is already here.' : 'No test matches.'} New tests are made under{' '}
            <Link href="/admin/mock-tests" className={styles.inlineLink}>
              Mock Tests
            </Link>
            .
          </p>
        )}
        {shown.map((t) => {
          const elsewhere = placedIn.get(t._id);
          return (
            <label key={t._id} className={cx(styles.pickRow, picked.includes(t._id) && styles.pickRowOn)}>
              <input type="checkbox" checked={picked.includes(t._id)} onChange={() => toggle(t._id)} />
              <span className={styles.pickText}>
                <span className={styles.itemTitle}>{t.title}</span>
                <span className={styles.itemMeta}>
                  {[t.exam, `${t.questionCount} questions`, formatDurationShort(t.durationMinutes), !t.isPublished && 'draft'].filter(Boolean).join(' · ')}
                </span>
                {elsewhere && <span className={styles.itemMeta}>{`Already in ${elsewhere.join(', ')}`}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <div className={styles.pickerFooter}>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onAdd(picked)} disabled={!picked.length}>
          {picked.length ? `Add ${plural(picked.length, 'test')}` : 'Add tests'}
        </Button>
      </div>
    </Modal>
  );
}

// Sections ("Previous year papers") → sub-sections ("2024") → tests, like a course's
// modules → submodules → lessons. A test can be in several sub-sections and series.
function ContentEditor({
  content,
  tests,
  exam,
  showErrors,
  onChange,
}: {
  content: SeriesContentInput;
  tests: MockTestSummary[];
  exam: string;
  showErrors: boolean;
  onChange: (content: SeriesContentInput) => void;
}) {
  const [picking, setPicking] = useState<{ s: number; sub: number } | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [confirm, setConfirm] = useState<{ title: string; message: string; run: () => void } | null>(null);
  // The title box of a section or sub-section just added gets the cursor.
  const [focusId, setFocusId] = useState<string | null>(null);
  const byId = new Map(tests.map((t) => [t._id, t]));
  const setSection = (s: number, change: Partial<Section>) => onChange(content.map((sec, i) => (i === s ? { ...sec, ...change } : sec)));
  const setSubs = (s: number, subsections: Subsection[]) => setSection(s, { subsections });
  const toggleCollapsed = (id: string) =>
    setCollapsed((c) => {
      const next = new Set(c);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const addSection = (title = '') => {
    const section: Section = { sectionId: newId(), title, subsections: [{ subsectionId: newId(), title: '', items: [] }] };
    onChange([...content, section]);
    setFocusId(title ? section.subsections[0].subsectionId : section.sectionId);
  };

  // Removing something that holds tests asks first; empty ones just go.
  const removeAsking = (what: string, testCount: number, run: () => void) => {
    if (!testCount) return run();
    setConfirm({ title: `Remove this ${what}?`, message: `Its ${plural(testCount, 'test')} come out of the series (the tests themselves aren't deleted). Nothing is saved until you press Save.`, run });
  };

  // Where each test already sits in this series, for the picker.
  const placedIn = new Map<string, string[]>();
  content.forEach((sec) =>
    sec.subsections.forEach((sub) =>
      sub.items.forEach((i) => placedIn.set(i.testId, [...(placedIn.get(i.testId) ?? []), sub.title.trim() || sec.title.trim() || 'an unnamed sub-section']))
    )
  );

  const titleInput = (id: string, value: string, onValue: (v: string) => void, placeholder: string, label: string) => {
    const invalid = showErrors && !value.trim();
    return (
      <Input
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={invalid || undefined}
        className={cx(styles.titleInput, invalid && styles.invalid)}
        autoFocus={focusId === id}
        onFocus={() => focusId === id && setFocusId(null)}
      />
    );
  };

  if (!content.length) {
    return (
      <div className={styles.emptyContent}>
        <p className={styles.emptyTitle}>No sections yet</p>
        <p className={styles.hint}>Start with a section. Pick a common one or make your own; you can rename it any time.</p>
        <div className={styles.ideas}>
          {SECTION_IDEAS.map((idea) => (
            <Button key={idea} variant="secondary" size="sm" onClick={() => addSection(idea)}>
              <IconPlus /> {idea}
            </Button>
          ))}
          <Button variant="ghost" size="sm" onClick={() => addSection()}>
            <IconPlus /> Empty section
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.content}>
      {content.length > 1 && (
        <div className={styles.contentTools}>
          <button type="button" className={styles.textButton} onClick={() => setCollapsed(new Set())}>
            Expand all
          </button>
          <button type="button" className={styles.textButton} onClick={() => setCollapsed(new Set(content.map((c) => c.sectionId)))}>
            Collapse all
          </button>
        </div>
      )}

      {content.map((section, s) => {
        const sectionTests = section.subsections.reduce((n, sub) => n + sub.items.length, 0);
        const sectionFree = section.subsections.reduce((n, sub) => n + sub.items.filter((i) => i.isPreviewFree).length, 0);
        const isCollapsed = collapsed.has(section.sectionId);
        return (
          <div key={section.sectionId} className={styles.section}>
            <div className={styles.sectionHead}>
              <button
                type="button"
                className={styles.collapse}
                onClick={() => toggleCollapsed(section.sectionId)}
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? 'Show section' : 'Hide section'}
              >
                <IconChevronDown className={cx(styles.chevron, isCollapsed && styles.chevronClosed)} />
              </button>
              <span className={styles.sectionNumber}>{s + 1}</span>
              {titleInput(section.sectionId, section.title, (title) => setSection(s, { title }), 'Section name, e.g. Previous year papers', 'Section name')}
              <MoveButtons
                label="section"
                index={s}
                length={content.length}
                onMove={(by) => onChange(move(content, s, by))}
                onRemove={() => removeAsking('section', sectionTests, () => onChange(content.filter((_, i) => i !== s)))}
              />
            </div>
            <p className={styles.sectionSummary}>
              {[plural(section.subsections.length, 'sub-section'), plural(sectionTests, 'test'), sectionFree ? `${sectionFree} free` : ''].filter(Boolean).join(' · ')}
            </p>

            {!isCollapsed && (
              <>
                {section.subsections.map((sub, k) => {
                  const setItems = (items: Subsection['items']) => setSubs(s, section.subsections.map((x, i) => (i === k ? { ...x, items } : x)));
                  const allFree = sub.items.length > 0 && sub.items.every((i) => i.isPreviewFree);
                  return (
                    <div key={sub.subsectionId} className={styles.subsection}>
                      <div className={styles.subHead}>
                        {titleInput(
                          sub.subsectionId,
                          sub.title,
                          (title) => setSubs(s, section.subsections.map((x, i) => (i === k ? { ...x, title } : x))),
                          'Sub-section name, e.g. 2024 or Unit 1 – Microeconomics',
                          'Sub-section name'
                        )}
                        <MoveButtons
                          label="sub-section"
                          index={k}
                          length={section.subsections.length}
                          onMove={(by) => setSubs(s, move(section.subsections, k, by))}
                          onRemove={() => removeAsking('sub-section', sub.items.length, () => setSubs(s, section.subsections.filter((_, i) => i !== k)))}
                        />
                      </div>

                      {sub.items.length ? (
                        <ul className={styles.items}>
                          {sub.items.map((item, j) => {
                            const test = byId.get(item.testId);
                            return (
                              <li key={item.testId} className={cx(styles.item, !test && styles.itemMissing)}>
                                <span className={styles.itemNumber}>{j + 1}</span>
                                <span className={styles.itemText}>
                                  <span className={styles.itemTitle}>{test?.title ?? 'Deleted test'}</span>
                                  <span className={styles.itemMeta}>
                                    {test ? `${test.questionCount} questions · ${formatDurationShort(test.durationMinutes)}` : 'This test no longer exists. Remove it.'}
                                  </span>
                                </span>
                                {test && !test.isPublished && (
                                  <Badge tone="warning">
                                    Draft test
                                  </Badge>
                                )}
                                <label className={styles.preview}>
                                  <Toggle
                                    checked={item.isPreviewFree}
                                    onChange={(on) => setItems(sub.items.map((x, i) => (i === j ? { ...x, isPreviewFree: on } : x)))}
                                    aria-label={`Free preview: ${test?.title ?? 'deleted test'}`}
                                  />
                                  <span>Free</span>
                                </label>
                                <MoveButtons
                                  label="test"
                                  index={j}
                                  length={sub.items.length}
                                  onMove={(by) => setItems(move(sub.items, j, by))}
                                  onRemove={() => setItems(sub.items.filter((_, i) => i !== j))}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className={styles.noTests}>No tests here yet.</p>
                      )}

                      <div className={styles.subFooter}>
                        <Button variant="secondary" size="sm" onClick={() => setPicking({ s, sub: k })}>
                          <IconPlus /> Add tests
                        </Button>
                        {sub.items.length > 1 && (
                          <button type="button" className={styles.textButton} onClick={() => setItems(sub.items.map((x) => ({ ...x, isPreviewFree: !allFree })))}>
                            {allFree ? 'Make none free' : 'Make all free'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const id = newId();
                    setSubs(s, [...section.subsections, { subsectionId: id, title: '', items: [] }]);
                    setFocusId(id);
                  }}
                >
                  <IconPlus /> Add a sub-section to “{section.title.trim() || `section ${s + 1}`}”
                </Button>
              </>
            )}
          </div>
        );
      })}

      <Button variant="secondary" onClick={() => addSection()}>
        <IconPlus /> Add a section
      </Button>

      {picking && (
        <TestPicker
          tests={tests}
          exam={exam}
          target={content[picking.s].subsections[picking.sub].title.trim() || content[picking.s].title.trim() || 'this sub-section'}
          here={new Set(content[picking.s].subsections[picking.sub].items.map((i) => i.testId))}
          placedIn={placedIn}
          onAdd={(ids) => {
            const { s, sub } = picking;
            onChange(
              content.map((sec, i) =>
                i !== s ? sec : { ...sec, subsections: sec.subsections.map((x, k) => (k !== sub ? x : { ...x, items: [...x.items, ...ids.map((testId) => ({ testId, isPreviewFree: false }))] })) }
              )
            );
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel="Remove"
          onConfirm={() => {
            confirm.run();
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

function CourseChecks({ courses, value, onChange }: { courses: ListedCourse[]; value: string[]; onChange: (ids: string[]) => void }) {
  const shown = courses.filter((c) => c.isPublished || c.isComingSoon || value.includes(c._id));
  return (
    <fieldset className={styles.checks}>
      <legend className={styles.hint}>Optional. Students enrolled in a ticked course (or a bundle with it) get the whole series without buying it.</legend>
      {!shown.length && <p className={styles.hint}>No published courses yet.</p>}
      {shown.map((c) => (
        <label key={c._id} className={styles.check}>
          <input type="checkbox" checked={value.includes(c._id)} onChange={() => onChange(value.includes(c._id) ? value.filter((id) => id !== c._id) : [...value, c._id])} />
          <span>{c.courseTitle}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Editor({ series, tests, courses }: { series: TestSeries; tests: MockTestSummary[]; courses: ListedCourse[] }) {
  const toast = useToast();
  const update = useUpdateTestSeries();
  const imageUpload = useImageUpload();
  const [designing, setDesigning] = useState(false);
  const uploadImage = async (file: File) => (await imageUpload.mutateAsync(file)).url;
  // A designed or ready-made image is uploaded like any other, then used.
  const applyDesign = async (image: Blob) => {
    const ext = image.type === 'image/webp' ? 'webp' : 'jpg';
    set('thumbnail', await uploadImage(new File([image], `series-thumbnail.${ext}`, { type: image.type })));
  };
  const [draft, setDraft] = useState<Draft>(() => draftOf(series));
  const [showErrors, setShowErrors] = useState(false);
  const [gone, setGone] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(series));
  const byId = new Map(tests.map((t) => [t._id, t]));
  const items = seriesItems(draft.content);
  const count = new Set(items.map((i) => i.testId)).size;
  const previews = items.filter((i) => i.isPreviewFree).length;
  const checklist = publishChecklist(draft, byId);
  const canPublish = checklist.every((c) => !c.required || c.done);

  const save = async (changes: Partial<Draft> = {}) => {
    const next = { ...draft, ...changes };
    const problems = saveProblems(next, byId);
    if (next.isPublished && !canPublish) problems.push(`Before publishing, add: ${checklist.filter((c) => c.required && !c.done).map((c) => c.label.toLowerCase()).join(', ')}.`);
    if (problems.length) {
      setShowErrors(true);
      toast.error(problems[0]);
      // After the red outlines render, take the admin to the first empty box.
      setTimeout(() => document.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    try {
      const saved = await update.mutateAsync({ id: series._id, input: next });
      setDraft(draftOf(saved));
      setShowErrors(false);
      toast.success(changes.isPublished === true ? 'Published' : changes.isPublished === false ? 'Unpublished' : 'Saved');
    } catch (error) {
      if (isNotFound(error)) setGone(true);
      toast.error(isNotFound(error) ? 'This test series no longer exists.' : error instanceof Error ? error.message : "Couldn't save");
    }
  };

  // Ctrl/⌘+S saves; leaving with unsaved changes asks first.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (gone) {
    return (
      <Card padding="md">
        <p>This test series was deleted, so these changes can&apos;t be saved.</p>
        <p className={styles.hint}>
          Check the{' '}
          <Link href="/admin/bin" className={styles.inlineLink}>
            Bin
          </Link>{' '}
          to restore it, or go back to{' '}
          <Link href="/admin/test-series" className={styles.inlineLink}>
            all test series
          </Link>{' '}
          and create it again.
        </p>
      </Card>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/admin/test-series" className={styles.back}>
          ← All test series
        </Link>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{draft.title || 'Untitled series'}</h1>
          <Badge tone={series.isPublished ? 'success' : 'neutral'}>{series.isPublished ? 'Published' : 'Draft'}</Badge>
        </div>
        <p className={styles.hint}>{`${plural(count, 'test')} · ${plural(previews, 'free preview')} · students pay ${formatPrice(seriesPrice(draft))}`}</p>
        <div className={styles.actions}>
          <Link href={`/mock-tests/series/${series.slug}`} target="_blank" className={styles.viewLink}>
            {series.isPublished ? 'View as student' : 'Preview page'}
          </Link>
          <Button variant="secondary" onClick={() => save({ isPublished: !series.isPublished })} disabled={update.isPending}>
            {series.isPublished ? 'Unpublish' : dirty ? 'Save and publish' : 'Publish'}
          </Button>
          <Button onClick={() => save()} disabled={!dirty || update.isPending}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </header>

      {!series.isPublished && (
        <Card padding="md" className={styles.checklistCard}>
          <h2 className={styles.cardTitle}>{canPublish ? 'Ready to publish' : 'Before you publish'}</h2>
          <ul className={styles.checklist}>
            {checklist.map((c) => (
              <li key={c.label} className={cx(styles.checkItem, c.done && styles.checkDone)}>
                <span className={styles.checkMark} aria-hidden="true">
                  {c.done ? <IconCheck /> : null}
                </span>
                <span>
                  {c.label}
                  {!c.required && <span className={styles.optional}> (recommended)</span>}
                  <span className="sr-only">{c.done ? ', done' : ', to do'}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card padding="md">
        <h2 className={styles.cardTitle}>1. Details</h2>
        <div className={styles.fields}>
          <FormField label="Title" htmlFor="s-title">
            <Input
              id="s-title"
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="UGC NET Economics Paper 2 – Test Series"
              aria-invalid={(showErrors && !draft.title.trim()) || undefined}
              className={cx(showErrors && !draft.title.trim() && styles.invalid)}
            />
          </FormField>
          <div className={styles.row}>
            <FormField label="Exam" htmlFor="s-exam" hint="Groups it on the mock tests page. Pick one already used so they sit together." className={styles.grow}>
              <Input id="s-exam" list="s-exams" value={draft.exam} onChange={(e) => set('exam', e.target.value)} placeholder="UGC NET Economics" />
              <datalist id="s-exams">
                {[...new Set(tests.map((t) => t.exam).filter(Boolean))].map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </FormField>
            <FormField label="Page address" htmlFor="s-slug" hint={`catolearning.com/mock-tests/series/${draft.slug || '…'}`} className={styles.grow}>
              <Input id="s-slug" value={draft.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
            </FormField>
          </div>
          <FormField label="Thumbnail (16:9, shown on its card and page)">
            <ImageField
              value={draft.thumbnail}
              onChange={(src) => set('thumbnail', src)}
              upload={uploadImage}
              crop={{ aspect: SERIES_THUMBNAIL.width / SERIES_THUMBNAIL.height, width: SERIES_THUMBNAIL.width }}
              extraActions={
                <Button variant="secondary" size="sm" onClick={() => setDesigning(true)}>
                  Design with text
                </Button>
              }
            />
          </FormField>
          <div className={styles.namedThumbs}>
            <p className={styles.hint}>Or pick one made with the series&apos; name and exam (they follow the title as you type):</p>
            <NamedThumbnails
              label="Test series"
              title={draft.title}
              subtitle={draft.exam}
              {...SERIES_THUMBNAIL}
              onPick={applyDesign}
              disabled={imageUpload.isPending}
            />
          </div>
          {designing && (
            <ThumbnailDesigner
              {...SERIES_THUMBNAIL}
              initialTitle={draft.title}
              initialLabel="Test series"
              initialSubtitle={draft.exam}
              onCancel={() => setDesigning(false)}
              onConfirm={async (image) => {
                await applyDesign(image);
                setDesigning(false);
              }}
              isSaving={imageUpload.isPending}
            />
          )}
          <FormField label="Description (who it's for, what's in it)">
            <RichTextEditor value={draft.description} onChange={(html) => set('description', html)} />
          </FormField>
        </div>
      </Card>

      <Card padding="md">
        <h2 className={styles.cardTitle}>2. Tests</h2>
        <p className={styles.hint}>
          Sections hold sub-sections, which hold tests: e.g. Previous year papers → 2024 → June 2024 paper. Once the series is published only its buyers can take these tests,
          except the ones switched to <strong>Free</strong>. Tests you add later reach past buyers too.
        </p>
        <ContentEditor content={draft.content} tests={tests} exam={draft.exam} showErrors={showErrors} onChange={(content) => set('content', content)} />
      </Card>

      <Card padding="md">
        <h2 className={styles.cardTitle}>3. Price</h2>
        <div className={styles.row}>
          <FormField label="Price in ₹" htmlFor="s-price">
            <Input
              id="s-price"
              type="number"
              min={1}
              value={draft.price || ''}
              onChange={(e) => set('price', Math.max(0, Number(e.target.value) || 0))}
              aria-invalid={(showErrors && !(draft.price > 0)) || undefined}
              className={cx(styles.narrow, showErrors && !(draft.price > 0) && styles.invalid)}
            />
          </FormField>
          <FormField label="Discount %" htmlFor="s-discount">
            <Input
              id="s-discount"
              type="number"
              min={0}
              max={100}
              value={draft.discount}
              onChange={(e) => set('discount', Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
              className={styles.narrow}
            />
          </FormField>
          <div className={styles.priceResult}>
            <span className={styles.hint}>Students pay</span>
            <strong>{formatPrice(seriesPrice(draft))}</strong>
            {draft.discount > 0 && <s className={styles.hint}>{formatPrice(draft.price)}</s>}
          </div>
        </div>
      </Card>

      <Card padding="md">
        <h2 className={styles.cardTitle}>4. Included with courses</h2>
        <CourseChecks courses={courses} value={draft.courseIds} onChange={(ids) => set('courseIds', ids)} />
      </Card>

      {dirty && (
        <div className={styles.saveBar}>
          <span>
            Unsaved changes <span className={styles.shortcut}>(Ctrl+S)</span>
          </span>
          <span className={styles.saveBarActions}>
            <Button variant="ghost" onClick={() => setDraft(draftOf(series))} disabled={update.isPending}>
              Discard
            </Button>
            <Button onClick={() => save()} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </span>
        </div>
      )}
    </div>
  );
}

// An admin's editor for one test series, laid out like the course editor's parts.
export default function TestSeriesEditorView({ seriesId }: { seriesId: string }) {
  const seriesQuery = useTestSeries(seriesId);
  const testsQuery = useMockTests();
  const coursesQuery = useCourses();
  return (
    <QueryState queries={[seriesQuery, testsQuery, coursesQuery]}>
      {(series, tests, courses) =>
        series ? (
          <Editor key={series._id} series={series} tests={tests} courses={courses} />
        ) : (
          <p>
            This test series doesn&apos;t exist.{' '}
            <Link href="/admin/test-series" className={styles.inlineLink}>
              Back to all test series
            </Link>
          </p>
        )
      }
    </QueryState>
  );
}
