'use client';

import { useState } from 'react';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { IconGrip, IconTrash, IconPlus, IconChevronUp, IconChevronDown } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { statsLabel, submoduleStats, type EditorSubmodule } from '../courseFormUtils';
import type { CurriculumActions } from '../useCurriculum';
import LessonRow from '../LessonRow';
import styles from './SubmoduleCard.module.css';

// Submodules are a step down from modules: an outlined (not filled) numbered
// badge, medium-weight title field — visually between a module's bold
// header and a lesson's light row. Also a drop target: a pool video or PDF
// dropped here (not on a specific lesson) appends a new lesson.
interface SubmoduleCardProps {
  submodule: EditorSubmodule;
  index: number;
  moduleId: string;
  actions: CurriculumActions;
  isDraggingPoolVideo: boolean;
  /** A file-pool PDF is being dragged: like a video, dropping it here adds a lesson. */
  isDraggingPoolFile: boolean;
}

export default function SubmoduleCard({ submodule, index, moduleId, actions, isDraggingPoolVideo, isDraggingPoolFile }: SubmoduleCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({
    id: submodule.submoduleId,
    data: { type: 'submodule', moduleId },
  });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const dropTarget = (isDraggingPoolVideo || isDraggingPoolFile) && isOver;
  // Closed until clicked; only a still-empty (just added) submodule opens, ready to fill in.
  const [expanded, setExpanded] = useState(() => submodule.lessons.length === 0);
  const stats = submoduleStats(submodule);
  const { submoduleId } = submodule;

  return (
    <div ref={setNodeRef} style={style} className={cx(styles.card, dropTarget && styles.dropTarget)}>
      <div className={styles.header}>
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label="Drag to reorder submodule">
          <IconGrip className={styles.gripIcon} />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={styles.toggle}
          aria-label={expanded ? 'Collapse submodule' : 'Expand submodule'}
        >
          {expanded ? <IconChevronUp className={styles.smallIcon} /> : <IconChevronDown className={styles.smallIcon} />}
        </button>
        <span className={styles.index}>{index + 1}</span>
        <input
          value={submodule.submoduleTitle}
          onChange={(e) => actions.updateSubmoduleTitle(moduleId, submoduleId, e.target.value)}
          className={styles.title}
          placeholder="Submodule title"
        />
        <span className={styles.stats}>{statsLabel(stats.lessonCount, stats.minutes)}</span>
        <button type="button" onClick={() => actions.removeSubmodule(moduleId, submoduleId)} className={styles.remove} aria-label="Remove submodule">
          <IconTrash className={styles.smallIcon} />
        </button>
      </div>

      <div className={cx(styles.body, !expanded && styles.collapsed)}>
        <SortableContext items={submodule.lessons.map((l) => l.lessonKey)} strategy={verticalListSortingStrategy}>
          {submodule.lessons.map((lesson, lIndex) => (
            <LessonRow
              key={lesson.lessonKey}
              lesson={lesson}
              index={lIndex}
              moduleId={moduleId}
              submoduleId={submoduleId}
              actions={actions}
              isDraggingPoolVideo={isDraggingPoolVideo}
                isDraggingPoolFile={isDraggingPoolFile}
            />
          ))}
        </SortableContext>
        <button type="button" onClick={() => actions.addLesson(moduleId, submoduleId)} className={styles.add}>
          <IconPlus className={styles.smallIcon} /> Add lesson
        </button>
        {dropTarget && <p className={styles.dropHint}>Drop to add as a new lesson</p>}
      </div>
    </div>
  );
}
