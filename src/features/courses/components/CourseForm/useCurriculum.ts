'use client';

import { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import { snapshotVideo, type Video, type VideoMeta } from '@/features/library';
import type { LibraryFile } from '@/features/files';
import type { Course } from '@/features/courses/types';
import {
  genModuleId,
  genSubmoduleId,
  genLessonKey,
  renumberDefaultModuleTitles,
  modulesFromCourse,
  type EditorLesson,
  type EditorModule,
  type EditorSubmodule,
} from './courseFormUtils';

// Editor state for a course's curriculum (modules > submodules > lessons)
// plus every mutation on it, including the single drag-and-drop router.
// Returned `actions` is passed down to the module/submodule/lesson cards so
// they don't each need a dozen individual callback props.
export function useCurriculum(initialCourse: Course | undefined, initialModules?: EditorModule[]) {
  const [modules, setModules] = useState(() => initialModules ?? renumberDefaultModuleTitles(modulesFromCourse(initialCourse)));
  // The pool video currently being dragged (null when not dragging) —
  // drives both the DragOverlay preview and the submodule/lesson drop
  // highlighting, which only makes sense while a pool video is in flight.
  const [activeDragItem, setActiveDragItem] = useState<Video | null>(null);
  // A PDF being dragged from the file pool (onto a lesson, to attach it).
  const [activeDragFile, setActiveDragFile] = useState<LibraryFile | null>(null);

  // "Add module" sits below the last module, so a new one appends there —
  // right where the button is — instead of jumping away to the top.
  const addModule = () => {
    setModules((prev) =>
      renumberDefaultModuleTitles([...prev, { moduleId: genModuleId(), moduleTitle: `Module ${prev.length + 1}`, submodules: [] }])
    );
  };

  const removeModule = (moduleId: string) => setModules((prev) => renumberDefaultModuleTitles(prev.filter((mod) => mod.moduleId !== moduleId)));

  const updateModuleTitle = (moduleId: string, value: string) => {
    setModules((prev) => prev.map((mod) => (mod.moduleId === moduleId ? { ...mod, moduleTitle: value } : mod)));
  };

  const addSubmodule = (moduleId: string) => {
    setModules((prev) =>
      prev.map((mod) =>
        mod.moduleId === moduleId
          ? {
              ...mod,
              submodules: [
                ...mod.submodules,
                { submoduleId: genSubmoduleId(), submoduleTitle: `Submodule ${mod.submodules.length + 1}`, lessons: [] },
              ],
            }
          : mod
      )
    );
  };

  const removeSubmodule = (moduleId: string, submoduleId: string) => {
    setModules((prev) =>
      prev.map((mod) =>
        mod.moduleId === moduleId ? { ...mod, submodules: mod.submodules.filter((s) => s.submoduleId !== submoduleId) } : mod
      )
    );
  };

  const updateSubmoduleTitle = (moduleId: string, submoduleId: string, value: string) => {
    setModules((prev) =>
      prev.map((mod) =>
        mod.moduleId === moduleId
          ? { ...mod, submodules: mod.submodules.map((s) => (s.submoduleId === submoduleId ? { ...s, submoduleTitle: value } : s)) }
          : mod
      )
    );
  };

  // Every lesson lives inside a submodule, so every lesson-list mutation is
  // addressed by (moduleId, submoduleId, ...).
  const updateSubmoduleLessons = (moduleId: string, submoduleId: string, updater: (lessons: EditorLesson[]) => EditorLesson[]) => {
    setModules((prev) =>
      prev.map((mod) =>
        mod.moduleId === moduleId
          ? {
              ...mod,
              submodules: mod.submodules.map((s) => (s.submoduleId === submoduleId ? { ...s, lessons: updater(s.lessons) } : s)),
            }
          : mod
      )
    );
  };

  const addLesson = (moduleId: string, submoduleId: string) => {
    const newLesson: EditorLesson = { lessonKey: genLessonKey(), lessonTitle: '', lessonDuration: 10, isPreviewFree: false, bunnyVideo: null, lessonUrl: null };
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) => [...lessons, newLesson]);
  };

  const removeLesson = (moduleId: string, submoduleId: string, lessonKey: string) => {
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) => lessons.filter((l) => l.lessonKey !== lessonKey));
  };

  const updateLesson = (moduleId: string, submoduleId: string, lessonKey: string, patch: Partial<EditorLesson>) => {
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) =>
      lessons.map((l) => (l.lessonKey === lessonKey ? { ...l, ...patch } : l))
    );
  };

  // A lesson's length always comes from its video; an untitled lesson also
  // takes the video's file name.
  const setLessonVideo = (moduleId: string, submoduleId: string, lessonKey: string, video: VideoMeta | null) => {
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) =>
      lessons.map((l) =>
        l.lessonKey !== lessonKey
          ? l
          : video
            ? { ...l, bunnyVideo: video, lessonDuration: Math.round(video.durationSeconds / 60) || 1, lessonTitle: l.lessonTitle || video.fileName.replace(/\.[^/.]+$/, '') }
            : { ...l, bunnyVideo: null }
      )
    );
  };

  const reorderSubmodules = (moduleId: string, submodules: EditorSubmodule[]) => {
    setModules((prev) => prev.map((mod) => (mod.moduleId === moduleId ? { ...mod, submodules } : mod)));
  };

  const reorderLessons = (moduleId: string, submoduleId: string, lessons: EditorLesson[]) => {
    updateSubmoduleLessons(moduleId, submoduleId, () => lessons);
  };

  // Dropping a pool video onto a submodule (not a specific lesson) appends
  // a new lesson built from it — the one-video equivalent of the old
  // "Import library" bulk action, just picked deliberately instead of all
  // at once.
  const addLessonFromVideo = (moduleId: string, submoduleId: string, video: Video) => {
    const newLesson: EditorLesson = {
      lessonKey: genLessonKey(),
      lessonTitle: video.fileName.replace(/\.[^/.]+$/, ''),
      lessonDuration: Math.round(video.durationSeconds / 60) || 1,
      isPreviewFree: false,
      bunnyVideo: snapshotVideo(video),
      lessonUrl: null,
    };
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) => [...lessons, newLesson]);
  };

  // A PDF dropped on a submodule: a new lesson named after it, with it attached
  // (its video is picked next, as publishing needs one).
  const addLessonFromFile = (moduleId: string, submoduleId: string, file: LibraryFile) => {
    const newLesson: EditorLesson = {
      lessonKey: genLessonKey(),
      lessonTitle: file.title,
      lessonDuration: 10,
      isPreviewFree: false,
      bunnyVideo: null,
      lessonUrl: null,
      attachments: [{ documentId: file._id, title: file.title, sizeBytes: file.sizeBytes }],
    };
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) => [...lessons, newLesson]);
  };

  // Adds a library PDF to a lesson; a file already on it isn't added twice.
  const attachFile = (moduleId: string, submoduleId: string, lessonKey: string, file: LibraryFile) => {
    updateSubmoduleLessons(moduleId, submoduleId, (lessons) =>
      lessons.map((l) =>
        l.lessonKey !== lessonKey || l.attachments?.some((a) => a.documentId === file._id)
          ? l
          : { ...l, attachments: [...(l.attachments ?? []), { documentId: file._id, title: file.title, sizeBytes: file.sizeBytes }] },
      ),
    );
  };

  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === 'pool-video') {
      setActiveDragItem(event.active.data.current.video);
    } else if (event.active.data.current?.type === 'pool-file') {
      setActiveDragFile(event.active.data.current.file);
    }
  };

  const handleDragCancel = () => {
    setActiveDragItem(null);
    setActiveDragFile(null);
  };

  // Single handler for every kind of drag in this form — module reorder,
  // submodule reorder (within its own module), lesson reorder (within its
  // own submodule), a pool video dropped onto either a lesson
  // (fills/replaces its video) or a submodule (adds a new lesson), and a pool
  // file dropped onto a lesson (attaches the PDF) — routed
  // by the active/over item's `type`.
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragItem(null);
    setActiveDragFile(null);
    if (!over) return;

    const activeData = active.data.current ?? {};
    const overData = over.data.current ?? {};
    const activeType = activeData.type;
    const overType = overData.type;

    if (activeType === 'module' && overType === 'module') {
      if (active.id === over.id) return;
      setModules((prev) => {
        const oldIndex = prev.findIndex((mod) => mod.moduleId === active.id);
        const newIndex = prev.findIndex((mod) => mod.moduleId === over.id);
        return renumberDefaultModuleTitles(arrayMove(prev, oldIndex, newIndex));
      });
      return;
    }

    if (activeType === 'submodule' && overType === 'submodule') {
      const moduleId: string = activeData.moduleId;
      if (overData.moduleId !== moduleId || active.id === over.id) return;
      const mod = modules.find((m) => m.moduleId === moduleId);
      if (!mod) return;
      const oldIndex = mod.submodules.findIndex((s) => s.submoduleId === active.id);
      const newIndex = mod.submodules.findIndex((s) => s.submoduleId === over.id);
      reorderSubmodules(moduleId, arrayMove(mod.submodules, oldIndex, newIndex));
      return;
    }

    if (activeType === 'lesson' && overType === 'lesson') {
      const { moduleId, submoduleId } = activeData as { moduleId: string; submoduleId: string };
      if (overData.moduleId !== moduleId || overData.submoduleId !== submoduleId || active.id === over.id) return;
      const list = modules.find((m) => m.moduleId === moduleId)?.submodules.find((s) => s.submoduleId === submoduleId)?.lessons;
      if (!list) return;
      const oldIndex = list.findIndex((l) => l.lessonKey === active.id);
      const newIndex = list.findIndex((l) => l.lessonKey === over.id);
      reorderLessons(moduleId, submoduleId, arrayMove(list, oldIndex, newIndex));
      return;
    }

    if (activeType === 'pool-file') {
      if (overType === 'lesson') attachFile(overData.moduleId, overData.submoduleId, String(over.id), activeData.file);
      else if (overType === 'submodule') addLessonFromFile(overData.moduleId, String(over.id), activeData.file);
      return;
    }

    if (activeType === 'pool-video') {
      const video: Video = activeData.video;
      if (overType === 'lesson') {
        setLessonVideo(overData.moduleId, overData.submoduleId, String(over.id), snapshotVideo(video));
      } else if (overType === 'submodule') {
        addLessonFromVideo(overData.moduleId, String(over.id), video);
      }
    }
  };

  const actions = {
    addModule,
    removeModule,
    updateModuleTitle,
    addSubmodule,
    removeSubmodule,
    updateSubmoduleTitle,
    addLesson,
    removeLesson,
    updateLesson,
    setLessonVideo,
  };

  return { modules, actions, activeDragItem, activeDragFile, handleDragStart, handleDragEnd, handleDragCancel };
}

export type Curriculum = ReturnType<typeof useCurriculum>;
export type CurriculumActions = Curriculum['actions'];

