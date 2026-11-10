import { http } from '@/api/http';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

// A lesson's PDF, for the in-player viewer only. The server refuses the
// request without the viewer header, so the URL is useless in a new tab.
export const fetchLessonDocument = (courseId: string, lessonId: string, documentId: string) =>
  http.getBytes(`/courses/${courseId}/lessons/${encodeURIComponent(lessonId)}/documents/${documentId}`, { [LESSON_DOCUMENT_HEADER]: 'view' });
