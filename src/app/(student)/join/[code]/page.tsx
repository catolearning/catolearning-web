import type { Metadata } from 'next';
import CollegeJoinView from '@/features/people/views/CollegeJoinView';

// A college's private join link: not for search results.
export const metadata: Metadata = { title: 'Join your college', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CollegeJoinView code={code} />;
}
