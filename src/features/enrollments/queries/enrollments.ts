import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { RemoteParams } from '@/shared/data-table/Pagination';
import * as enrollmentsService from '@/features/enrollments/services/enrollments';
import type { EnrollmentInput, PaymentMethod } from '@/features/enrollments/types';
import { useAuth } from '@/features/auth';
import { hasEnded } from '@/features/courses';
import type { ProductRef } from '@/features/marketing';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Enrollment and payment writes (payments reuse this list) change
// student/course counts, each other's rows (enrollment.paymentStatus) and
// both dashboards.
export const ENROLLMENT_AFFECTED = [keys.enrollments.all, keys.payments.all, keys.students.all, keys.courses.all, keys.dashboard.all, keys.bundles.all, keys.mockTests.all, keys.testSeries.all];

export const useEnrollments = () => useQuery({ queryKey: keys.enrollments.list, queryFn: enrollmentsService.listEnrollments });

// The page stays on screen while the next one loads.
export const useEnrollmentsPage = (params: RemoteParams) =>
  useQuery({ queryKey: keys.enrollments.page(params), queryFn: () => enrollmentsService.listEnrollmentsPage(params), placeholderData: keepPreviousData });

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
  // An enrollment whose validity has ended doesn't count: the course is locked until it's bought again.
  const byCourse = new Map(query.data?.map((e) => [e.courseId, e]));
  const isEnrolledIn = (courseId: string) => {
    const e = byCourse.get(courseId);
    return Boolean(e && !hasEnded(e.expiresAt));
  };
  return { ...query, isEnrolledIn, enrollmentIn: (courseId: string) => byCourse.get(courseId) ?? null };
}

/** The student's own courses with their lessons (My learning, Continue learning); idle for anyone else. */
export function useMyCourses() {
  const { user, role } = useAuth();
  return useQuery({ queryKey: keys.enrollments.myCourses(user?._id), queryFn: enrollmentsService.listMyCourses, enabled: role === 'student' });
}

// Buying changes bundle prices too (owned courses come off), coupon uses, and which tests
// the student can take (bought, or with a course).
export const useCheckout = () =>
  useApiMutation(
    ({ item, method, couponCode }: { item: ProductRef; method: PaymentMethod; couponCode?: string }) => enrollmentsService.checkout(item, method, couponCode),
    [...ENROLLMENT_AFFECTED, keys.coupons.all, keys.bundles.all, keys.mockTests.all, keys.testSeries.all, keys.liveSeries.all, keys.liveTests.all, keys.studyMaterials.all]
  );
