import type { Coupon, CouponInput, CouponPreview, CouponType, MyReferral } from '@/features/marketing/types';
import { http } from '@/api/http';

export const listCoupons = (type: CouponType) => http.get<Coupon[]>(`/coupons?type=${type}`);

export const createCoupon = (input: CouponInput) => http.post<Coupon>('/coupons', input);

export const updateCoupon = (id: string, input: Partial<CouponInput>) => http.patch<Coupon>(`/coupons/${id}`, input);

export const deleteCoupon = (id: string) => http.delete(`/coupons/${id}`);

// What a code does to a course's price, before paying (the server prices it).
export const previewCoupon = (item: { courseId: string } | { bundleId: string }, code: string) => http.post<CouponPreview>('/me/coupons/preview', { ...item, code });

// The signed-in student's referral code and rewards (the code is made on first request).
export const getMyReferral = () => http.get<MyReferral>('/me/referral');
