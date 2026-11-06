import type { Metadata } from 'next';
import RefundPolicyView from '@/features/legal/views/RefundPolicyView';

export const metadata: Metadata = { title: 'Refund and cancellation policy', alternates: { canonical: '/refund-policy' } };

export default function Page() {
  return <RefundPolicyView />;
}
