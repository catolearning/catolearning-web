'use client';

import { useMemo } from 'react';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FilePoolPanel, PoolFileCard } from '@/features/files';
import { VideoPoolPanel, PoolVideoCard, type Library, type Video } from '@/features/library';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import { IconPlus } from '@/shared/ui/icons';
import { collisionDetectionStrategy } from '../courseFormUtils';
import type { Curriculum } from '../useCurriculum';
import ModuleCard from '../ModuleCard';
import styles from './CurriculumStep.module.css';

// Step 2 of the course wizard: the draggable video and file pools beside the
// module > submodule > lesson tree. One DndContext covers both so a pool
// video can be dropped straight onto a submodule or lesson, and a pool PDF
// onto a lesson. The submit
// buttons carry which one was clicked (draft, coming soon or publish) as their value.
// Coming soon needs no lessons yet: the course is listed but can't be bought.
interface CurriculumStepProps {
  curriculum: Curriculum;
  /** The course educator's Video Library — the only videos a lesson can use. */
  poolLibraries: Library[];
  videos: Video[];
  isSaving: boolean;
  onBack: () => void;
  onCancel: () => void;
}

export default function CurriculumStep({ curriculum, poolLibraries, videos, isSaving, onBack, onCancel }: CurriculumStepProps) {
  const { modules, actions, activeDragItem, activeDragFile, handleDragStart, handleDragEnd, handleDragCancel } = curriculum;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Pool videos already placed on a lesson (matched by Bunny videoId, since
  // a lesson's bunnyVideo is a snapshot copy, not a live reference to the
  // pool record) — the pool panel hides these, so once a video is used it
  // empties out of the pool rather than staying pickable for a second spot.
  // Derived from current state, not tracked separately, so a video
  // reappears automatically the moment its lesson is removed or replaced.
  const usedPoolVideoIds = useMemo(() => {
    const usedBunnyVideoIds = new Set<string>();
    modules.forEach((mod) =>
      mod.submodules.forEach((sub) =>
        sub.lessons.forEach((l) => {
          if (l.bunnyVideo?.videoId) usedBunnyVideoIds.add(l.bunnyVideo.videoId);
        })
      )
    );
    return new Set(videos.filter((v) => usedBunnyVideoIds.has(v.videoId)).map((v) => v._id));
  }, [modules, videos]);

  // How many lessons in this course already show each library PDF (the file pool marks them).
  const fileUsage = useMemo(() => {
    const counts = new Map<string, number>();
    modules.forEach((mod) =>
      mod.submodules.forEach((sub) => sub.lessons.forEach((l) => l.attachments?.forEach((a) => counts.set(a.documentId, (counts.get(a.documentId) ?? 0) + 1)))),
    );
    return counts;
  }, [modules]);

  return (
    <Card as="section" padding="md" className={styles.card}>
      <div>
        <button type="button" onClick={onBack} className={styles.back}>
          ← Back to course details
        </button>
        <h2 className={styles.title}>Modules, submodules &amp; lessons</h2>
      </div>

      <div className={styles.actions}>
        <Button type="submit" name="publishAction" value="draft" variant="secondary" size="lg" disabled={isSaving}>
          Save as Draft
        </Button>
        <Button type="submit" name="publishAction" value="coming-soon" variant="secondary" size="lg" disabled={isSaving}>
          Save as Coming soon
        </Button>
        <Button type="submit" name="publishAction" value="publish" size="lg" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Publish'}
        </Button>
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>

      {modules.length === 0 && <p className={styles.empty}>No modules yet — add one to get started.</p>}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetectionStrategy}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className={styles.layout}>
          {/* Both pools share one sticky column, so either is a drag away on a long course. */}
          <div className={styles.pools}>
            <VideoPoolPanel libraries={poolLibraries} videos={videos} excludeVideoIds={usedPoolVideoIds} className={styles.pool} />
            <FilePoolPanel usage={fileUsage} />
          </div>

          <div className={styles.modules}>
            <SortableContext items={modules.map((mod) => mod.moduleId)} strategy={verticalListSortingStrategy}>
              <div className={styles.moduleList}>
                {modules.map((mod, modIndex) => (
                  <ModuleCard
                    key={mod.moduleId}
                    module={mod}
                    index={modIndex}
                    actions={actions}
                    isDraggingPoolVideo={Boolean(activeDragItem)}
                    isDraggingPoolFile={Boolean(activeDragFile)}
                  />
                ))}
              </div>
            </SortableContext>
            <button type="button" onClick={actions.addModule} className={styles.addModule}>
              <IconPlus className={styles.plus} /> Add module
            </button>
          </div>
        </div>

        <DragOverlay>
          {activeDragItem ? <PoolVideoCard video={activeDragItem} dragging /> : activeDragFile ? <PoolFileCard file={activeDragFile} dragging /> : null}
        </DragOverlay>
      </DndContext>
    </Card>
  );
}
