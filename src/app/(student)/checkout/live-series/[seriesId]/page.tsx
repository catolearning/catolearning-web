import TestCheckoutView from '@/features/enrollments/views/TestCheckoutView';

export default async function Page({ params, searchParams }: { params: Promise<{ seriesId: string }>; searchParams: Promise<{ coupon?: string }> }) {
  const [{ seriesId }, { coupon }] = await Promise.all([params, searchParams]);
  return <TestCheckoutView live seriesId={seriesId} coupon={typeof coupon === 'string' ? coupon.slice(0, 40) : undefined} />;
}
