import StudentsView from '@/features/people/views/StudentsView';

// ?college=<id>: one college's students (linked from the Colleges page).
export default async function Page({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const { college } = await searchParams;
  return <StudentsView collegeId={college ?? null} />;
}
