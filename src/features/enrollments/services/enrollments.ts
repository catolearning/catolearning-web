import type { Enrollment, EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { http } from '@/api/http';
import { payWithRazorpay, type RazorpayOrder } from '@/features/enrollments/lib/razorpayCheckout';

export interface EnrollmentFilters {
  /** Only enrollments in this educator's courses. */
  educatorId?: string;
}

export const listEnrollments = (filters: EnrollmentFilters = {}) => http.get<Enrollment[]>('/enrollments', { educatorId: filters.educatorId });

export const createEnrollment = (input: EnrollmentInput) => http.post<Enrollment>('/enrollments', input);

export const updateEnrollment = (id: string, input: Partial<EnrollmentInput>) => http.patch<Enrollment>(`/enrollments/${id}`, input);

export const deleteEnrollment = (id: string) => http.delete(`/enrollments/${id}`);

// The signed-in student's own enrollments.
export const listMyEnrollments = () => http.get<Enrollment[]>('/me/enrollments');

// Pays for and enrolls the signed-in student: the server prices the course
// and opens a Razorpay order, the buyer pays in Razorpay's widget, and the
// server verifies the signed result before enrolling. Rejects if the buyer
// closes the widget.
export async function checkout(courseId: string, method: PaymentMethod): Promise<Enrollment> {
  const order = await http.post<RazorpayOrder>('/me/checkout', { courseId, method });
  const result = await payWithRazorpay(order, method);
  return http.post<Enrollment>('/me/checkout/verify', result);
}
