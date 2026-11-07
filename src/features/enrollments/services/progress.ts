import type { CourseProgress } from '@/features/enrollments/types';
import { http } from '@/api/http';

// The signed-in student's progress across all their courses. Courses with
// nothing watched yet simply have no entry.
export const listMyProgress = () => http.get<CourseProgress[]>('/me/progress');

export const markLessonComplete = (courseId: string, lessonId: string) =>
  http.post<CourseProgress>(`/me/progress/${courseId}/lessons/${encodeURIComponent(lessonId)}`);

export const unmarkLessonComplete = (courseId: string, lessonId: string) =>
  http.delete<CourseProgress>(`/me/progress/${courseId}/lessons/${encodeURIComponent(lessonId)}`);
