'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isNotFound } from '@/api/errors';
import { useCourses, type ListedCourse } from '@/features/courses';
import { useImageUpload } from '@/features/media';
import { MATERIAL_THUMBNAIL, materialItems, materialPath, materialPrice } from '@/features/materials/lib/materials';
import { useStudyMaterial, useStudyMaterials, useUpdateStudyMaterial } from '@/features/materials/queries/materials';
import MaterialCurriculum, { type FileInfo, type MaterialContent } from '@/features/materials/components/MaterialCurriculum';
import type { StudyMaterial, StudyMaterialInput } from '@/features/materials/types';
import cx from '@/shared/lib/cx';
import { formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import { IconCheck } from '@/shared/ui/icons';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import ThumbnailDesigner, { NamedThumbnails } from '@/shared/ui/ThumbnailDesigner';
import { useToast } from '@/shared/ui/Toast';
import styles from './StudyMaterialEditorView.module.css';
import DuplicateMaterialButton from '@/features/materials/components/DuplicateMaterialButton';

// The editor (TipTap, ~125 KB) loads only on this page, client-side.
const RichTextEditor = dynamic(() => import('@/shared/ui/RichTextEditor'), { ssr: false, loading: () => <div className={styles.editorLoading} /> });

type Draft = Required<Omit<StudyMaterialInput, 'content'>> & { content: MaterialContent };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const draftOf = (m: StudyMaterial): Draft => ({
  title: m.title,
  slug: m.slug,
  description: m.description,
  exam: m.exam,
  thumbnail: m.thumbnail,
  price: m.price,
  discount: m.discount,
  courseIds: m.courseIds,
  isPublished: m.isPublished,
  content: m.content.map((mod) => ({
    moduleId: mod.moduleId,
    title: mod.title,
    submodules: mod.submodules.map((sub) => ({
      submoduleId: sub.submoduleId,
      title: sub.title,
      items: sub.items.map(({ documentId, isPreviewFree }) => ({ documentId, isPreviewFree })),
    })),
  })),
});

const filesOf = (m: StudyMaterial) =>
  new Map<string, FileInfo>(materialItems(m.content).flatMap((i) => (i.title !== undefined ? [[i.documentId, { title: i.title, sizeBytes: i.sizeBytes ?? 0 }] as const] : [])));

// What the server would refuse, worded for the admin, checked before sending.
function saveProblems(draft: Draft, files: Map<string, FileInfo>) {
  const problems: string[] = [];
  if (!draft.title.trim()) problems.push('Give the study material a title.');
  if (!(draft.price > 0)) problems.push('Set a price above ₹0.');
  draft.content.forEach((mod, s) => {
    if (!mod.title.trim()) problems.push(`Name module ${s + 1}.`);
    mod.submodules.forEach((sub, k) => {
      if (!sub.title.trim()) problems.push(`Name submodule ${k + 1} in “${mod.title.trim() || `module ${s + 1}`}”.`);
      if (sub.items.some((i) => !files.has(i.documentId))) problems.push(`Remove the deleted PDF from “${sub.title.trim() || `submodule ${k + 1}`}”.`);
    });
  });
  return problems;
}

// What publishing needs (required) and what makes the page sell (recommended).
function publishChecklist(draft: Draft) {
  const items = materialItems(draft.content);
  return [
    { label: 'A title', done: Boolean(draft.title.trim()), required: true },
    { label: 'A price', done: draft.price > 0, required: true },
    { label: 'At least one PDF', done: items.length > 0, required: true },
    { label: 'A free preview PDF, so students can see what they get', done: items.some((i) => i.isPreviewFree), required: false },
    { label: 'A thumbnail', done: Boolean(draft.thumbnail), required: false },
    { label: 'A description', done: Boolean(draft.description.replace(/<[^>]*>/g, '').trim()), required: false },
  ];
}

function CourseChecks({ courses, value, onChange }: { courses: ListedCourse[]; value: string[]; onChange: (ids: string[]) => void }) {
  const shown = courses.filter((c) => c.isPublished || c.isComingSoon || value.includes(c._id));
  return (
    <fieldset className={styles.checks}>
      <legend className={styles.hint}>Optional. Students enrolled in a ticked course (or a bundle with it) get this study material without buying it.</legend>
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

function Editor({ material, courses, exams }: { material: StudyMaterial; courses: ListedCourse[]; exams: string[] }) {
  const toast = useToast();
  const update = useUpdateStudyMaterial();
  const imageUpload = useImageUpload();
  const [designing, setDesigning] = useState(false);
  const uploadImage = async (file: File) => (await imageUpload.mutateAsync(file)).url;
  const applyDesign = async (image: Blob) => {
    const ext = image.type === 'image/webp' ? 'webp' : 'jpg';
    set('thumbnail', await uploadImage(new File([image], `material-thumbnail.${ext}`, { type: image.type })));
  };
  const [draft, setDraft] = useState<Draft>(() => draftOf(material));
  const [files, setFiles] = useState(() => filesOf(material));
  const [showErrors, setShowErrors] = useState(false);
  const [gone, setGone] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(material));
  const items = materialItems(draft.content);
  const previews = items.filter((i) => i.isPreviewFree).length;
  const checklist = publishChecklist(draft);
  const canPublish = checklist.every((c) => !c.required || c.done);

  const save = async (changes: Partial<Draft> = {}) => {
    const next = { ...draft, ...changes };
    const problems = saveProblems(next, files);
    if (next.isPublished && !canPublish) problems.push(`Before publishing, add: ${checklist.filter((c) => c.required && !c.done).map((c) => c.label.toLowerCase()).join(', ')}.`);
    if (problems.length) {
      setShowErrors(true);
      toast.error(problems[0]);
      setTimeout(() => document.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    try {
      const saved = await update.mutateAsync({ id: material._id, input: next });
      setDraft(draftOf(saved));
      setFiles(filesOf(saved));
      setShowErrors(false);
      toast.success(changes.isPublished === true ? 'Published' : changes.isPublished === false ? 'Unpublished' : 'Saved');
    } catch (error) {
      if (isNotFound(error)) setGone(true);
      toast.error(isNotFound(error) ? 'This study material no longer exists.' : error instanceof Error ? error.message : "Couldn't save");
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
        <p>This study material was deleted, so these changes can&apos;t be saved.</p>
        <p className={styles.hint}>
          Check the{' '}
          <Link href="/admin/bin" className={styles.inlineLink}>
            Bin
          </Link>{' '}
          to restore it, or go back to{' '}
          <Link href="/admin/study-materials" className={styles.inlineLink}>
            all study materials
          </Link>
          .
        </p>
      </Card>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/admin/study-materials" className={styles.back}>
          ← All study materials
        </Link>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>{draft.title || 'Untitled study material'}</h1>
          <Badge tone={material.isPublished ? 'success' : 'neutral'}>{material.isPublished ? 'Published' : 'Draft'}</Badge>
        </div>
        <p className={styles.hint}>{`${plural(items.length, 'PDF')} · ${plural(previews, 'free preview')} · students pay ${formatPrice(materialPrice(draft))}`}</p>
        <div className={styles.actions}>
          <Link href={materialPath(material)} target="_blank" className={styles.viewLink}>
            {material.isPublished ? 'View as student' : 'Preview page'}
          </Link>
          <DuplicateMaterialButton materialId={material._id} className={styles.viewLink} />
          <Button variant="secondary" onClick={() => save({ isPublished: !material.isPublished })} disabled={update.isPending}>
            {material.isPublished ? 'Unpublish' : dirty ? 'Save and publish' : 'Publish'}
          </Button>
          <Button onClick={() => save()} disabled={!dirty || update.isPending}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </header>

      {!material.isPublished && (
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
          <FormField label="Title" htmlFor="m-title">
            <Input
              id="m-title"
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="UGC NET Economics – Complete Notes"
              aria-invalid={(showErrors && !draft.title.trim()) || undefined}
              className={cx(showErrors && !draft.title.trim() && styles.invalid)}
            />
          </FormField>
          <div className={styles.row}>
            <FormField label="Exam" htmlFor="m-exam" hint="Groups it on the study materials page. Pick one already used so they sit together." className={styles.grow}>
              <Input id="m-exam" list="m-exams" value={draft.exam} onChange={(e) => set('exam', e.target.value)} placeholder="UGC NET Economics" />
              <datalist id="m-exams">
                {exams.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </FormField>
            <FormField label="Page address" htmlFor="m-slug" hint={`catolearning.com/study-materials/${draft.slug || '…'}`} className={styles.grow}>
              <Input id="m-slug" value={draft.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))} />
            </FormField>
          </div>
          <FormField label="Thumbnail (16:9, shown on its card and page)">
            <ImageField
              value={draft.thumbnail}
              onChange={(src) => set('thumbnail', src)}
              upload={uploadImage}
              crop={{ aspect: MATERIAL_THUMBNAIL.width / MATERIAL_THUMBNAIL.height, width: MATERIAL_THUMBNAIL.width }}
              extraActions={
                <Button variant="secondary" size="sm" onClick={() => setDesigning(true)}>
                  Design with text
                </Button>
              }
            />
          </FormField>
          <div className={styles.namedThumbs}>
            <p className={styles.hint}>Or pick one made with its name and exam (they follow the title as you type):</p>
            <NamedThumbnails label="Study material" title={draft.title} subtitle={draft.exam} {...MATERIAL_THUMBNAIL} onPick={applyDesign} disabled={imageUpload.isPending} />
          </div>
          {designing && (
            <ThumbnailDesigner
              {...MATERIAL_THUMBNAIL}
              initialTitle={draft.title}
              initialLabel="Study material"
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
        <h2 className={styles.cardTitle}>2. Modules &amp; PDFs</h2>
        <p className={styles.hint}>
          Like a course: modules hold submodules, which hold PDFs from the File Library (e.g. Unit 1 – Microeconomics → Consumer theory → your notes). Students read
          them on the site only, with no download or print. Once it&apos;s published, only its buyers can read them, except the ones switched to <strong>Free</strong>.
          PDFs you add later reach past buyers too.
        </p>
        <MaterialCurriculum
          content={draft.content}
          files={files}
          showErrors={showErrors}
          onChange={(content) => set('content', content)}
          onFiles={(added) => setFiles((f) => new Map([...f, ...added]))}
        />
      </Card>

      <Card padding="md">
        <h2 className={styles.cardTitle}>3. Price</h2>
        <div className={styles.row}>
          <FormField label="Price in ₹" htmlFor="m-price">
            <Input
              id="m-price"
              type="number"
              min={1}
              value={draft.price || ''}
              onChange={(e) => set('price', Math.max(0, Number(e.target.value) || 0))}
              aria-invalid={(showErrors && !(draft.price > 0)) || undefined}
              className={cx(styles.narrow, showErrors && !(draft.price > 0) && styles.invalid)}
            />
          </FormField>
          <FormField label="Discount %" htmlFor="m-discount">
            <Input
              id="m-discount"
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
            <strong>{formatPrice(materialPrice(draft))}</strong>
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
            <Button variant="ghost" onClick={() => setDraft(draftOf(material))} disabled={update.isPending}>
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

// An admin's editor for one study material, laid out like the test series editor.
export default function StudyMaterialEditorView({ materialId }: { materialId: string }) {
  const materialQuery = useStudyMaterial(materialId);
  const allQuery = useStudyMaterials();
  const coursesQuery = useCourses();
  return (
    <QueryState queries={[materialQuery, allQuery, coursesQuery]}>
      {(material, all, courses) =>
        material ? (
          <Editor key={material._id} material={material} courses={courses} exams={[...new Set(all.map((m) => m.exam).filter(Boolean))]} />
        ) : (
          <p>
            This study material doesn&apos;t exist.{' '}
            <Link href="/admin/study-materials" className={styles.inlineLink}>
              Back to all study materials
            </Link>
          </p>
        )
      }
    </QueryState>
  );
}
