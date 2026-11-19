import MaterialCheckoutView from '@/features/enrollments/views/MaterialCheckoutView';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ coupon?: string }> }) {
  const [{ id }, { coupon }] = await Promise.all([params, searchParams]);
  return <MaterialCheckoutView materialId={id} coupon={typeof coupon === 'string' ? coupon.slice(0, 40) : undefined} />;
}
