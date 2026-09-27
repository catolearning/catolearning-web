// Dashboard types as the frontend receives them from the API —
// part of the contract the backend must satisfy.

import type { Enrollment, Payment } from '@/features/enrollments/types';

export interface AdminDashboard {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
  pendingPayments: number;
  recentEnrollments: Enrollment[];
  recentPayments: Payment[];
}

export interface InstructorDashboard {
  courseCount: number;
  studentCount: number;
  totalEarnings: number;
  averageRating: string;
  recentEnrollments: Enrollment[];
}
