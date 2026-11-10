import { fetchLessonDocument } from '@/features/enrollments/services/documents';

// The viewer fetches a PDF once per open and never caches it, so this is a
// loader for DocumentViewer rather than a TanStack query.
export const lessonDocumentLoader = (courseId: string, lessonId: string, documentId: string) => () =>
  fetchLessonDocument(courseId, lessonId, documentId);
