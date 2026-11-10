'use client';

import { useState } from 'react';
import { SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { IconGrip, IconTrash, IconPlus, IconChevronUp, IconChevronDown } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import { statsLabel, moduleStats, type EditorModule } from '../courseFormUtils';
import type { CurriculumActions } from '../useCurriculum';
import SubmoduleCard from '../SubmoduleCard';
import styles from './ModuleCard.module.css';

// Modules are the bold, top-level container: numbered badge, larger title
// field, shaded header bar — visually the "parent" of the submodule cards
// nested inside, which in turn hold the lesson rows. Every lesson lives
// inside a submodule, so a module itself isn't a drop target — only its
// submodules and their lessons are.
interface ModuleCardProps {
  module: EditorModule;
  index: number;
  actions: CurriculumActions;
  isDraggingPoolVideo: boolean;
  /** A file-pool PDF is being dragged: lessons (not submodules) are its drop targets. */
  isDraggingPoolFile: boolean;
}

export default function ModuleCard({ module, index, actions, isDraggingPoolVideo, isDraggingPoolFile }: ModuleCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: module.moduleId,
    data: { type: 'module' },
  });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  // Closed until clicked; only a still-empty (just added) module opens, ready to fill in.
  const [expanded, setExpanded] = useState(() => module.submodules.length === 0);
  const stats = moduleStats(module);
  const { moduleId } = module;

  return (
    <div ref={setNodeRef} style={style} className={styles.card}>
      <div className={styles.header}>
        <button type="button" {...attributes} {...listeners} className={styles.grip} aria-label="Drag to reorder module">
          <IconGrip className={styles.gripIcon} />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={styles.toggle}
          aria-label={expanded ? 'Collapse module' : 'Expand module'}
        >
          {expanded ? <IconChevronUp className={styles.icon} /> : <IconChevronDown className={styles.icon} />}
        </button>
        <span className={styles.index}>{index + 1}</span>
        <div className={styles.heading}>
          <input
            value={module.moduleTitle}
            onChange={(e) => actions.updateModuleTitle(moduleId, e.target.value)}
            className={styles.title}
            placeholder="Module title"
          />
          <p className={styles.stats}>{statsLabel(stats.lessonCount, stats.minutes)}</p>
        </div>
        <button type="button" onClick={() => actions.removeModule(moduleId)} className={styles.remove} aria-label="Remove module">
          <IconTrash className={styles.icon} />
        </button>
      </div>

      <div className={cx(styles.body, !expanded && styles.collapsed)}>
        <SortableContext items={module.submodules.map((s) => s.submoduleId)} strategy={verticalListSortingStrategy}>
          <div className={styles.submodules}>
            {module.submodules.map((submodule, sIndex) => (
              <SubmoduleCard
                key={submodule.submoduleId}
                submodule={submodule}
                index={sIndex}
                moduleId={moduleId}
                actions={actions}
                isDraggingPoolVideo={isDraggingPoolVideo}
                isDraggingPoolFile={isDraggingPoolFile}
              />
            ))}
          </div>
        </SortableContext>

        <button type="button" onClick={() => actions.addSubmodule(moduleId)} className={styles.add}>
          <IconPlus className={styles.smallIcon} /> Add submodule
        </button>
      </div>
    </div>
  );
}
