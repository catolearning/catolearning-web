import type { Metadata } from 'next';
import DocumentReaderView from '@/features/enrollments/views/DocumentReaderView';

export const metadata: Metadata = { title: 'Lesson notes', robots: { index: false } };

type Props = { params: Promise<{ courseId: string; lessonId: string; documentId: string }> };

export default async function Page({ params }: Props) {
  const { courseId, lessonId, documentId } = await params;
  return <DocumentReaderView courseId={courseId} lessonId={decodeURIComponent(lessonId)} documentId={documentId} />;
}
