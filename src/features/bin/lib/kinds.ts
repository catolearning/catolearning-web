import type { BinKind } from '@/features/bin/types';

export const KIND_LABELS: Record<BinKind, string> = {
  course: 'Course',
  mockTest: 'Mock test',
  mockSection: 'Test section',
  mockQuestion: 'Test question',
  video: 'Video',
  videoCollection: 'Video collection',
  file: 'PDF',
  fileCollection: 'PDF collection',
  educator: 'Educator',
  testimonial: 'Testimonial',
  coupon: 'Coupon',
  campaign: 'Campaign',
  bundle: 'Bundle',
  testSeries: 'Test series',
  liveTest: 'Live mock test',
  liveSeries: 'Live test series',
  studyMaterial: 'Study material',
  college: 'College',
  ticket: 'Ticket',
  expense: 'Expense',
};
