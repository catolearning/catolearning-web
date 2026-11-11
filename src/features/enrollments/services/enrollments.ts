import type { Enrollment, EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { http } from '@/api/http';
import { payWithRazorpay, type RazorpayOrder } from '@/features/enrollments/lib/razorpayCheckout';

export const listEnrollments = () => http.get<Enrollment[]>('/enrollments');

export const createEnrollment = (input: EnrollmentInput) => http.post<Enrollment>('/enrollments', input);

export const updateEnrollment = (id: string, input: Partial<EnrollmentInput>) => http.patch<Enrollment>(`/enrollments/${id}`, input);

export const deleteEnrollment = (id: string) => http.delete(`/enrollments/${id}`);

// The signed-in student's own enrollments.
export const listMyEnrollments = () => http.get<Enrollment[]>('/me/enrollments');

// Pays for and enrolls the signed-in student: the server prices the course
// and opens a Razorpay order, the buyer pays in Razorpay's widget, and the
// server verifies the signed result before enrolling. Rejects if the buyer
// closes the widget. A coupon code is re-checked and priced by the server.
// `item` is a course or a bundle (which enrolls in each of its courses; the first enrollment comes back).
export async function checkout(item: { courseId: string } | { bundleId: string }, method: PaymentMethod, couponCode?: string): Promise<Enrollment> {
  const order = await http.post<RazorpayOrder>('/me/checkout', { ...item, method, couponCode });
  const result = await payWithRazorpay(order, method);
  return http.post<Enrollment>('/me/checkout/verify', result);
}
