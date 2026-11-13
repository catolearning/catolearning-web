import type { ProductRef } from '@/features/marketing/types';
import { useQuery } from '@tanstack/react-query';
import * as couponsService from '@/features/marketing/services/coupons';
import { useAuth } from '@/features/auth';
import type { CouponInput, CouponType } from '@/features/marketing/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

const AFFECTED = [keys.coupons.all];

export const useCoupons = (type: CouponType) => useQuery({ queryKey: keys.coupons.list(type), queryFn: () => couponsService.listCoupons(type) });

export const useCreateCoupon = () => useApiMutation((input: CouponInput) => couponsService.createCoupon(input), AFFECTED);

export const useUpdateCoupon = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<CouponInput> }) => couponsService.updateCoupon(id, input), AFFECTED);

// Payments keep the code but lose their link to it.
export const useDeleteCoupon = () => useApiMutation(couponsService.deleteCoupon, [...AFFECTED, keys.payments.all]);

// Not cached: a code's validity depends on the moment and on other students' payments.
export const usePreviewCoupon = () =>
  useApiMutation(({ item, code }: { item: ProductRef; code: string }) => couponsService.previewCoupon(item, code), []);

export function useMyReferral() {
  const { user, role } = useAuth();
  return useQuery({ queryKey: keys.coupons.mine(user?._id), queryFn: couponsService.getMyReferral, enabled: role === 'student' });
}
