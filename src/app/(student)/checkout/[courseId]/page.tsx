import CheckoutView from '@/features/enrollments/views/CheckoutView';

export default async function Page({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ coupon?: string }> }) {
  const [{ courseId }, { coupon }] = await Promise.all([params, searchParams]);
  return <CheckoutView courseId={courseId} coupon={typeof coupon === 'string' ? coupon.slice(0, 40) : undefined} />;
}
