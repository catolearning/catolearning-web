import type { Metadata } from 'next';
import MyMistakesView from '@/features/tests/views/MyMistakesView';

export const metadata: Metadata = { title: 'My mistakes', robots: { index: false } };

export default function Page() {
  return <MyMistakesView />;
}
