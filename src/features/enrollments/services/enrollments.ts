import type { Course } from '@/features/courses';
import type { Enrollment, EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { http } from '@/api/http';
import { pageQuery, type RemotePage, type RemoteParams } from '@/shared/data-table/Pagination';
import type { ProductRef } from '@/features/marketing';
import { PaymentVerifyError, payWithRazorpay, type RazorpayOrder } from '@/features/enrollments/lib/razorpayCheckout';

export const listEnrollments = () => http.get<Enrollment[]>('/enrollments');

/** One page of the admin list (course enrollments and test series places), searched and filtered by the server. */
export const listEnrollmentsPage = (params: RemoteParams) => http.get<RemotePage<Enrollment>>(`/enrollments${pageQuery(params)}`);

export const createEnrollment = (input: EnrollmentInput) => http.post<Enrollment>('/enrollments', input);

export const updateEnrollment = (id: string, input: Partial<EnrollmentInput>) => http.patch<Enrollment>(`/enrollments/${id}`, input);

export const deleteEnrollment = (id: string) => http.delete(`/enrollments/${id}`);

// The signed-in student's own enrollments.
export const listMyEnrollments = () => http.get<Enrollment[]>('/me/enrollments');

/** The student's own courses, with every lesson (the course list leaves lessons out). */
export const listMyCourses = () => http.get<Course[]>('/me/courses');

// Pays for and enrolls the signed-in student: the server prices the course
// and opens a Razorpay order, the buyer pays in Razorpay's widget, and the
// server verifies the signed result before enrolling. Rejects with
// PaymentCancelledError if the buyer closes the widget, and with
// PaymentVerifyError (carrying the payment id) if Razorpay took the money
// but the verify call failed: the webhook still completes that order. A coupon code is re-checked and priced by the server.
// `item` is a course, a bundle (which enrolls in each of its courses), a mock test or a test series.
// The payment id comes back: unique per sale, so the ad platforms count the purchase once.
export async function checkout(item: ProductRef, method: PaymentMethod, couponCode?: string): Promise<{ paymentId: string }> {
  const order = await http.post<RazorpayOrder>('/me/checkout', { ...item, method, couponCode });
  const result = await payWithRazorpay(order, method);
  try {
    return await http.post<{ paymentId: string }>('/me/checkout/verify', result);
  } catch (error) {
    throw new PaymentVerifyError(result.paymentId, error instanceof Error ? error.message : 'Could not confirm the payment');
  }
}
