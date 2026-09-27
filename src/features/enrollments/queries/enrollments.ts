import { useQuery } from '@tanstack/react-query';
import * as enrollmentsService from '@/features/enrollments/services/enrollments';
import type { EnrollmentFilters } from '@/features/enrollments/services/enrollments';
import type { EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { useAuth } from '@/features/auth/authStore';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Enrollment and payment writes (payments reuse this list) change
// student/course counts, each other's rows (enrollment.paymentStatus) and
// both dashboards.
export const ENROLLMENT_AFFECTED = [keys.enrollments.all, keys.payments.all, keys.students.all, keys.courses.all, keys.dashboard.all];

export const useEnrollments = (filters: EnrollmentFilters = {}) =>
  useQuery({ queryKey: keys.enrollments.list(filters), queryFn: () => enrollmentsService.listEnrollments(filters) });

export const useCreateEnrollment = () => useApiMutation((input: EnrollmentInput) => enrollmentsService.createEnrollment(input), ENROLLMENT_AFFECTED);

export const useUpdateEnrollment = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<EnrollmentInput> }) => enrollmentsService.updateEnrollment(id, input), ENROLLMENT_AFFECTED);

export const useDeleteEnrollment = () => useApiMutation(enrollmentsService.deleteEnrollment, ENROLLMENT_AFFECTED);

// ---- The signed-in student -----------------------------------------------

// Only a signed-in student has enrollments; for anyone else the query stays
// idle and isEnrolledIn is always false.
export function useMyEnrollments() {
  const { user, role } = useAuth();
  const query = useQuery({
    queryKey: keys.enrollments.mine(user?._id),
    queryFn: enrollmentsService.listMyEnrollments,
    enabled: role === 'student',
  });
  const courseIds = new Set(query.data?.map((e) => e.courseId));
  return { ...query, isEnrolledIn: (courseId: string) => courseIds.has(courseId) };
}

export const useCheckout = () =>
  useApiMutation(({ courseId, method }: { courseId: string; method: PaymentMethod }) => enrollmentsService.checkout(courseId, method), ENROLLMENT_AFFECTED);
