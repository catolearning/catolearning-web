import type { Metadata } from 'next';
import UnsubscribeView from '@/features/marketing/views/UnsubscribeView';

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ u?: string; t?: string }> }) {
  const { u, t } = await searchParams;
  return <UnsubscribeView u={u} t={t} />;
}
