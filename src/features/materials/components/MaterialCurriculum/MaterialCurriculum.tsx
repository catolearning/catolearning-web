'use client';

import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FilePickerModal, FilePoolPanel, PoolFileCard, type LibraryFile } from '@/features/files';
import type { StudyMaterialInput } from '@/features/materials/types';
import cx from '@/shared/lib/cx';
import { formatFileSize } from '@/shared/lib/format';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { IconChevronDown, IconChevronUp, IconGrip, IconPlus, IconTrash } from '@/shared/ui/icons';
import Input from '@/shared/ui/Input';
import Toggle from '@/shared/ui/Toggle';
import styles from './MaterialCurriculum.module.css';

export type MaterialContent = NonNullable<StudyMaterialInput['content']>;
type Module = MaterialContent[number];
type Submodule = Module['submodules'][number];
type Item = Submodule['items'][number];
/** What the editor knows about each PDF: from the server, or from the pool or picker for ones just added. */
export type FileInfo = { title: string; sizeBytes: number };

// One click starts a module with a common name; the admin can rename it.
const MODULE_IDEAS = ['Unit-wise notes', 'Short notes for revision', 'Previous year questions, solved', 'Slides'];

const newId = () => Math.random().toString(36).slice(2, 10);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const newSubmodule = (n: number): Submodule => ({ submoduleId: newId(), title: `Submodule ${n}`, items: [] });
const newModule = (n: number, title = `Module ${n}`): Module => ({ moduleId: newId(), title, submodules: [newSubmodule(1)] });

/** Moves the entry at `index` one place up (-1) or down (+1). */
function move<T>(list: T[], index: number, by: -1 | 1) {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

// Drop targets, from the most specific: a PDF row, a submodule, a module. The pointer is inside all
// three at once, so the innermost wins; with the pointer outside them all, the nearest rectangle.
const ORDER = { item: 0, submodule: 1, module: 2 } as Record<string, number>;
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  const hits = within.length ? within : rectIntersection(args);
  return [...hits].sort(
    (a, b) => (ORDER[String(a.data?.droppableContainer?.data.current?.type)] ?? 9) - (ORDER[String(b.data?.droppableContainer?.data.current?.type)] ?? 9),
  );
};

const itemKey = (sub: Submodule, documentId: string) => `item:${sub.submoduleId}:${documentId}`;

function Actions({
  index,
  length,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  length: number;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  label: string;
}) {
  return (
    <span className={styles.actions}>
      <button type="button" className={styles.iconButton} onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`} title="Move up">
        <IconChevronUp />
      </button>
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => onMove(1)}
        disabled={index === length - 1}
        aria-label={`Move ${label} down`}
        title="Move down"
      >
        <IconChevronDown />
      </button>
      <button type="button" className={cx(styles.iconButton, styles.remove)} onClick={onRemove} aria-label={`Remove ${label}`} title="Remove">
        <IconTrash />
      </button>
    </span>
  );
}

function PdfRow({
  sub,
  item,
  index,
  file,
  onChange,
  onRemove,
}: {
  sub: Submodule;
  item: Item;
  index: number;
  file: FileInfo | undefined;
  onChange: (item: Item) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: itemKey(sub, item.documentId),
    data: { type: 'item', submoduleId: sub.submoduleId, documentId: item.documentId },
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(styles.item, !file && styles.missing, isDragging && styles.dragging)}
    >
      <button type="button" ref={setActivatorNodeRef} className={styles.grip} aria-label={`Drag ${file?.title ?? 'PDF'}`} {...attributes} {...listeners}>
        <IconGrip />
      </button>
      <span className={styles.number}>{index + 1}</span>
      <span className={styles.pdfBadge} aria-hidden="true">
        PDF
      </span>
      <span className={styles.itemText}>
        <span className={styles.itemTitle}>{file?.title ?? 'Deleted PDF'}</span>
        <span className={styles.itemMeta}>{file ? formatFileSize(file.sizeBytes) : 'No longer in the File Library. Remove it.'}</span>
      </span>
      <label className={styles.free}>
        <Toggle
          checked={item.isPreviewFree}
          onChange={(on) => onChange({ ...item, isPreviewFree: on })}
          aria-label={`Free preview: ${file?.title ?? 'deleted PDF'}`}
        />
        <span>Free</span>
      </label>
      <button type="button" className={cx(styles.iconButton, styles.remove)} onClick={onRemove} aria-label={`Remove ${file?.title ?? 'PDF'}`} title="Remove">
        <IconTrash />
      </button>
    </li>
  );
}

function SubmoduleBox({
  mod,
  sub,
  index,
  count,
  files,
  dragging,
  showErrors,
  onChange,
  onMove,
  onRemove,
  onPick,
}: {
  mod: Module;
  sub: Submodule;
  index: number;
  count: number;
  files: Map<string, FileInfo>;
  dragging: boolean;
  showErrors: boolean;
  onChange: (sub: Submodule) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onPick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `sub:${sub.submoduleId}`,
    data: { type: 'submodule', moduleId: mod.moduleId, submoduleId: sub.submoduleId },
  });
  const invalid = showErrors && !sub.title.trim();
  const allFree = sub.items.length > 0 && sub.items.every((i) => i.isPreviewFree);
  return (
    <div ref={setNodeRef} className={cx(styles.submodule, dragging && isOver && styles.dropTarget)}>
      <div className={styles.subHead}>
        <span className={styles.subBadge}>{index + 1}</span>
        <Input
          value={sub.title}
          onChange={(e) => onChange({ ...sub, title: e.target.value })}
          placeholder="Submodule name, e.g. Consumer theory"
          aria-label="Submodule name"
          aria-invalid={invalid || undefined}
          className={cx(styles.subTitle, invalid && styles.invalid)}
        />
        <Actions label="submodule" index={index} length={count} onMove={onMove} onRemove={onRemove} />
      </div>
      <SortableContext items={sub.items.map((i) => itemKey(sub, i.documentId))} strategy={verticalListSortingStrategy}>
        {sub.items.length ? (
          <ol className={styles.items}>
            {sub.items.map((item, j) => (
              <PdfRow
                key={item.documentId}
                sub={sub}
                item={item}
                index={j}
                file={files.get(item.documentId)}
                onChange={(next) => onChange({ ...sub, items: sub.items.map((x, i) => (i === j ? next : x)) })}
                onRemove={() => onChange({ ...sub, items: sub.items.filter((_, i) => i !== j) })}
              />
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>Drag PDFs here from the File pool.</p>
        )}
      </SortableContext>
      <div className={styles.subFooter}>
        <Button variant="ghost" size="sm" onClick={onPick}>
          <IconPlus /> Add PDFs
        </Button>
        {sub.items.length > 1 && (
          <button
            type="button"
            className={styles.textButton}
            onClick={() => onChange({ ...sub, items: sub.items.map((x) => ({ ...x, isPreviewFree: !allFree })) })}
          >
            {allFree ? 'Make none free' : 'Make all free'}
          </button>
        )}
      </div>
    </div>
  );
}

function ModuleCard({
  mod,
  index,
  count,
  files,
  dragging,
  showErrors,
  onChange,
  onMove,
  onRemove,
  onPick,
}: {
  mod: Module;
  index: number;
  count: number;
  files: Map<string, FileInfo>;
  dragging: boolean;
  showErrors: boolean;
  onChange: (mod: Module) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onPick: (submoduleId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const { setNodeRef, isOver } = useDroppable({ id: `module:${mod.moduleId}`, data: { type: 'module', moduleId: mod.moduleId } });
  const invalid = showErrors && !mod.title.trim();
  const pdfs = mod.submodules.reduce((n, s) => n + s.items.length, 0);
  const free = mod.submodules.reduce((n, s) => n + s.items.filter((i) => i.isPreviewFree).length, 0);
  const setSub = (k: number, sub: Submodule) => onChange({ ...mod, submodules: mod.submodules.map((x, i) => (i === k ? sub : x)) });

  return (
    <div ref={setNodeRef} className={cx(styles.module, dragging && isOver && styles.dropTarget)}>
      <div className={styles.moduleHead}>
        <button
          type="button"
          className={styles.collapse}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? 'Hide module' : 'Show module'}
        >
          <IconChevronDown className={cx(styles.chevron, !open && styles.chevronClosed)} />
        </button>
        <span className={styles.moduleBadge}>{index + 1}</span>
        <Input
          value={mod.title}
          onChange={(e) => onChange({ ...mod, title: e.target.value })}
          placeholder="Module name, e.g. Unit 1 – Microeconomics"
          aria-label="Module name"
          aria-invalid={invalid || undefined}
          className={cx(styles.moduleTitle, invalid && styles.invalid)}
        />
        <Actions label="module" index={index} length={count} onMove={onMove} onRemove={onRemove} />
      </div>
      <p className={styles.summary}>
        {[plural(mod.submodules.length, 'submodule'), plural(pdfs, 'PDF'), free ? `${free} free` : ''].filter(Boolean).join(' · ')}
      </p>
      {open && (
        <div className={styles.moduleBody}>
          {mod.submodules.map((sub, k) => (
            <SubmoduleBox
              key={sub.submoduleId}
              mod={mod}
              sub={sub}
              index={k}
              count={mod.submodules.length}
              files={files}
              dragging={dragging}
              showErrors={showErrors}
              onChange={(next) => setSub(k, next)}
              onMove={(by) => onChange({ ...mod, submodules: move(mod.submodules, k, by) })}
              onRemove={() => onChange({ ...mod, submodules: mod.submodules.filter((_, i) => i !== k) })}
              onPick={() => onPick(sub.submoduleId)}
            />
          ))}
          <button
            type="button"
            className={styles.addSub}
            onClick={() => onChange({ ...mod, submodules: [...mod.submodules, newSubmodule(mod.submodules.length + 1)] })}
          >
            <IconPlus /> Add submodule
          </button>
        </div>
      )}
    </div>
  );
}

// A study material's contents, built like a course's curriculum: the File pool on the left, modules →
// submodules → PDFs on the right. Drag a PDF from the pool onto a submodule (or a module: its last
// submodule), drag rows by their handle to reorder them (also into another submodule), or use each
// submodule's Add PDFs. A PDF used here empties out of the pool.
export default function MaterialCurriculum({
  content,
  files,
  showErrors,
  onChange,
  onFiles,
}: {
  content: MaterialContent;
  files: Map<string, FileInfo>;
  showErrors: boolean;
  onChange: (content: MaterialContent) => void;
  onFiles: (added: [string, FileInfo][]) => void;
}) {
  const [dragFile, setDragFile] = useState<LibraryFile | null>(null);
  const [dragItem, setDragItem] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ message: string; run: () => void } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const used = new Set(content.flatMap((m) => m.submodules.flatMap((s) => s.items.map((i) => i.documentId))));

  const setModule = (s: number, mod: Module) => onChange(content.map((m, i) => (i === s ? mod : m)));
  const findSub = (submoduleId: string) => {
    for (const m of content) for (const s of m.submodules) if (s.submoduleId === submoduleId) return { m, s };
    return null;
  };
  // Puts PDFs into a submodule (at `at`, else the end), leaving out any it already has.
  const addTo = (submoduleId: string, documentIds: string[], at?: number) =>
    onChange(
      content.map((m) => ({
        ...m,
        submodules: m.submodules.map((s) => {
          if (s.submoduleId !== submoduleId) return s;
          const fresh = documentIds.filter((id) => !s.items.some((i) => i.documentId === id)).map((documentId) => ({ documentId, isPreviewFree: false }));
          const items = [...s.items];
          items.splice(at ?? items.length, 0, ...fresh);
          return { ...s, items };
        }),
      })),
    );

  const onDragStart = ({ active }: DragStartEvent) => {
    const data = active.data.current;
    if (data?.type === 'pool-file') setDragFile(data.file as LibraryFile);
    else if (data?.type === 'item') setDragItem(String(active.id));
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragFile(null);
    setDragItem(null);
    const from = active.data.current;
    const to = over?.data.current;
    if (!from || !to) return;
    // Where it lands: a row's submodule just at that row, a submodule's end, or a module's last submodule.
    const target =
      to.type === 'item'
        ? { submoduleId: String(to.submoduleId), at: findSub(String(to.submoduleId))?.s.items.findIndex((i) => i.documentId === to.documentId) }
        : to.type === 'submodule'
          ? { submoduleId: String(to.submoduleId), at: undefined }
          : to.type === 'module'
            ? { submoduleId: content.find((m) => m.moduleId === to.moduleId)?.submodules.at(-1)?.submoduleId, at: undefined }
            : null;

    if (from.type === 'pool-file') {
      const file = from.file as LibraryFile;
      onFiles([[file._id, { title: file.title, sizeBytes: file.sizeBytes }]]);
      if (target?.submoduleId) addTo(target.submoduleId, [file._id], target.at);
      else if (to.type === 'module') {
        // A module with no submodule yet gets one.
        const s = content.findIndex((m) => m.moduleId === to.moduleId);
        const sub = { ...newSubmodule(1), items: [{ documentId: file._id, isPreviewFree: false }] };
        setModule(s, { ...content[s], submodules: [sub] });
      }
      return;
    }

    if (from.type === 'item' && target?.submoduleId) {
      const source = findSub(String(from.submoduleId));
      const dest = findSub(target.submoduleId);
      if (!source || !dest) return;
      const item = source.s.items.find((i) => i.documentId === from.documentId)!;
      if (source.s.submoduleId === dest.s.submoduleId) {
        const oldIndex = source.s.items.indexOf(item);
        const newIndex = target.at ?? source.s.items.length - 1;
        if (oldIndex === newIndex) return;
        const items = arrayMove(source.s.items, oldIndex, newIndex);
        onChange(content.map((m) => ({ ...m, submodules: m.submodules.map((s) => (s.submoduleId === source.s.submoduleId ? { ...s, items } : s)) })));
        return;
      }
      // Into another submodule: out of this one, into that one (unless it's already there).
      if (dest.s.items.some((i) => i.documentId === item.documentId)) return;
      onChange(
        content.map((m) => ({
          ...m,
          submodules: m.submodules.map((s) => {
            if (s.submoduleId === source.s.submoduleId) return { ...s, items: s.items.filter((i) => i !== item) };
            if (s.submoduleId !== dest.s.submoduleId) return s;
            const items = [...s.items];
            items.splice(target.at ?? items.length, 0, item);
            return { ...s, items };
          }),
        })),
      );
    }
  };

  const removeModule = (s: number) => {
    const pdfs = content[s].submodules.reduce((n, sub) => n + sub.items.length, 0);
    const run = () => onChange(content.filter((_, i) => i !== s));
    if (!pdfs) return run();
    setConfirm({
      message: `Its ${plural(pdfs, 'PDF')} come out of the study material (the files stay in the File Library). Nothing is saved until you press Save.`,
      run,
    });
  };

  const draggedItem =
    dragItem && content.flatMap((m) => m.submodules.flatMap((s) => s.items.map((i) => ({ key: itemKey(s, i.documentId), i })))).find((x) => x.key === dragItem);

  return (
    // Drop areas are measured all through a drag: the page scrolls under a long material (by itself near
    // the edges, too), and boxes measured at the start would then point at the wrong submodule.
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => (setDragFile(null), setDragItem(null))}
    >
      <div className={styles.layout}>
        <div className={styles.pool}>
          <FilePoolPanel excludeFileIds={used} hint="Drag a PDF onto a submodule to add it, or onto a module to add it to its last submodule." />
        </div>

        <div className={styles.modules}>
          {!content.length ? (
            <div className={styles.start}>
              <p className={styles.startTitle}>No modules yet</p>
              <p className={styles.hint}>Start with a module. Pick a common name or make your own; you can rename it any time.</p>
              <div className={styles.ideas}>
                {MODULE_IDEAS.map((idea) => (
                  <Button key={idea} variant="secondary" size="sm" onClick={() => onChange([newModule(1, idea)])}>
                    <IconPlus /> {idea}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            content.map((mod, s) => (
              <ModuleCard
                key={mod.moduleId}
                mod={mod}
                index={s}
                count={content.length}
                files={files}
                dragging={Boolean(dragFile || dragItem)}
                showErrors={showErrors}
                onChange={(next) => setModule(s, next)}
                onMove={(by) => onChange(move(content, s, by))}
                onRemove={() => removeModule(s)}
                onPick={setPicking}
              />
            ))
          )}
          <button type="button" className={styles.addModule} onClick={() => onChange([...content, newModule(content.length + 1)])}>
            <IconPlus /> Add module
          </button>
        </div>
      </div>

      <DragOverlay>
        {dragFile ? (
          <PoolFileCard file={dragFile} dragging />
        ) : draggedItem ? (
          <div className={cx(styles.item, styles.overlay)}>
            <span className={styles.pdfBadge}>PDF</span>
            <span className={styles.itemTitle}>{files.get(draggedItem.i.documentId)?.title ?? 'PDF'}</span>
          </div>
        ) : null}
      </DragOverlay>

      {picking && (
        <FilePickerModal
          selectedIds={findSub(picking)?.s.items.map((i) => i.documentId) ?? []}
          onPick={(picked) => {
            onFiles(picked.map((f) => [f._id, { title: f.title, sizeBytes: f.sizeBytes }]));
            addTo(
              picking,
              picked.map((f) => f._id),
            );
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title="Remove this module?"
          message={confirm.message}
          confirmLabel="Remove"
          onConfirm={() => {
            confirm.run();
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </DndContext>
  );
}
