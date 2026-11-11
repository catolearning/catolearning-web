import type { BinKind } from '@/features/bin/types';

export const KIND_LABELS: Record<BinKind, string> = {
  course: 'Course',
  mockTest: 'Mock test',
  mockQuestion: 'Test question',
  video: 'Video',
  videoCollection: 'Video collection',
  file: 'PDF',
  fileCollection: 'PDF collection',
  educator: 'Educator',
  testimonial: 'Testimonial',
};
