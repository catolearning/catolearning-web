import BundleCheckoutView from '@/features/enrollments/views/BundleCheckoutView';

export default async function Page({ params, searchParams }: { params: Promise<{ bundleId: string }>; searchParams: Promise<{ coupon?: string }> }) {
  const [{ bundleId }, { coupon }] = await Promise.all([params, searchParams]);
  return <BundleCheckoutView bundleId={bundleId} coupon={typeof coupon === 'string' ? coupon.slice(0, 40) : undefined} />;
}
