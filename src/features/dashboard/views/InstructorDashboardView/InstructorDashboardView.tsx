'use client';

import { useScopedEducatorId } from '@/features/auth/useScopedEducator';
import { useInstructorDashboard } from '@/features/dashboard/queries/dashboard';
import { formatCurrency } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import StatCard, { StatGrid } from '@/features/dashboard/components/StatCard';
import DashboardPanel, { type DashboardColumn } from '@/features/dashboard/components/DashboardPanel';
import PersonCell from '@/shared/data-table/PersonCell';
import { IconCourses, IconStudents, IconPayments, IconEnrollments } from '@/shared/ui/icons';
import type { Enrollment } from '@/features/enrollments/types';
import styles from './InstructorDashboardView.module.css';

const enrollmentColumns: DashboardColumn<Enrollment>[] = [
  { key: 'student', width: '40%', render: (e) => <PersonCell imageUrl={e.student?.imageUrl} name={e.student?.name ?? 'Unknown'} /> },
  { key: 'course', width: '60%', muted: true, render: (e) => e.course?.courseTitle ?? 'Unknown course' },
];

export default function InstructorDashboardView() {
  const educatorId = useScopedEducatorId('instructor')!;
  const dashboardQuery = useInstructorDashboard(educatorId);

  return (
    <QueryState queries={[dashboardQuery]}>
      {(dashboard) => (
        <div className={styles.page}>
          <StatGrid>
            <StatCard icon={IconCourses} label="My Courses" value={dashboard.courseCount} />
            <StatCard icon={IconStudents} label="My Students" value={dashboard.studentCount} />
            <StatCard icon={IconPayments} label="Total Earnings" value={formatCurrency(dashboard.totalEarnings)} />
            <StatCard icon={IconEnrollments} label="Avg. Rating" value={dashboard.averageRating} />
          </StatGrid>

          <DashboardPanel
            title="Latest Enrollments"
            viewAllHref="/instructor/students"
            columns={enrollmentColumns}
            rows={dashboard.recentEnrollments}
            emptyLabel="No enrollments yet."
            className={styles.panel}
          />
        </div>
      )}
    </QueryState>
  );
}
