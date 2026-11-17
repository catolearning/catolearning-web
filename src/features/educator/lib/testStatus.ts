import type { MockTestSummary } from '@/features/tests';

type Tone = 'neutral' | 'info' | 'success' | 'warning';

/** Where an educator's test stands, in one label: published or not, and its review (or its proposed changes'). */
export function educatorTestStatus(test: MockTestSummary): { label: string; tone: Tone } {
  if (test.isPublished) {
    const changes = test.revision?.status;
    if (changes === 'submitted') return { label: 'Published · changes in review', tone: 'info' };
    if (changes === 'returned') return { label: 'Published · changes requested', tone: 'warning' };
    if (test.revision) return { label: 'Published · changes not submitted', tone: 'warning' };
    return { label: 'Published', tone: 'success' };
  }
  if (test.review?.status === 'submitted') return { label: 'In review', tone: 'info' };
  if (test.review?.status === 'returned') return { label: 'Changes requested', tone: 'warning' };
  return { label: 'Draft', tone: 'neutral' };
}
