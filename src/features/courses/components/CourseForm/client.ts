'use client';

// The course editor for other features (the educator panel), behind a client boundary: its helpers
// import @dnd-kit, which can't load on the server, and the courses barrel is used by server pages too.
export { default as CourseForm } from './CourseForm';
export { readBackup, removeBackup, writeBackup } from './courseDraft';
export type { CourseDraft, SaveAs } from './courseDraft';
