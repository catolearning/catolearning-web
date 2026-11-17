import type { CourseReviewInfo } from '@/features/courses';

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';


/** Where an educator's course stands, in one label: its listing and its review together. */
export function educatorCourseStatus(course: { isPublished: boolean; isComingSoon: boolean; review: CourseReviewInfo }): { label: string; tone: Tone } {
  const listed = course.isPublished || course.isComingSoon;
  const live = course.isPublished ? 'Published' : 'Coming soon';
  const { status, hasPendingEdit } = course.review;
  if (status === 'submitted') return listed ? { label: `${live} · changes in review`, tone: 'info' } : { label: 'In review', tone: 'info' };
  if (status === 'returned') return { label: listed ? `${live} · changes requested` : 'Changes requested', tone: 'warning' };
  if (listed && hasPendingEdit) return { label: `${live} · changes not submitted`, tone: 'warning' };
  return listed ? { label: live, tone: course.isPublished ? 'success' : 'info' } : { label: 'Draft', tone: 'neutral' };
}
