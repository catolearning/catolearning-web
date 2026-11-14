import type { Metadata } from 'next';
import ExamInstructionsView from '@/features/tests/views/ExamInstructionsView';

export const metadata: Metadata = { title: 'Mock test instructions', robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ testId: string }>; searchParams: Promise<{ live?: string }> }) {
  const [{ testId }, { live }] = await Promise.all([params, searchParams]);
  // ?live=<id>: joining that live mock test.
  return <ExamInstructionsView testId={testId} liveTestId={typeof live === 'string' ? live : undefined} />;
}
