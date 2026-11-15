'use client';

import { useAdminDashboard } from '@/features/dashboard/queries/dashboard';
import { formatCurrency } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import StatCard, { StatGrid } from '@/features/dashboard/components/StatCard';
import DashboardPanel, { type DashboardColumn } from '@/features/dashboard/components/DashboardPanel';
import PersonCell from '@/shared/data-table/PersonCell';
import { IconCourses, IconStudents, IconPayments, IconEnrollments } from '@/shared/ui/icons';
import type { Enrollment, Payment } from '@/features/enrollments';
import { AnnouncementEditor } from '@/features/home';
import { AdminAlerts } from '@/features/system';
import styles from './AdminDashboardView.module.css';

const enrollmentColumns: DashboardColumn<Enrollment>[] = [
  { key: 'student', label: 'Student', width: '40%', render: (e) => <PersonCell imageUrl={e.student?.imageUrl} name={e.student?.name ?? 'Unknown'} /> },
  { key: 'course', label: 'Course', width: '60%', muted: true, render: (e) => e.course?.courseTitle ?? 'Unknown course' },
];

const paymentColumns: DashboardColumn<Payment>[] = [
  { key: 'student', label: 'Student', width: '40%', render: (p) => p.student?.name ?? 'Unknown' },
  { key: 'amount', label: 'Amount', width: '30%', muted: true, nowrap: true, render: (p) => formatCurrency(p.amount) },
  { key: 'status', label: 'Status', width: '30%', muted: true, capitalize: true, render: (p) => p.status },
];

export default function AdminDashboardView() {
  const dashboardQuery = useAdminDashboard();

  return (
    <QueryState queries={[dashboardQuery]}>
      {(dashboard) => (
        <div className={styles.page}>
          <AdminAlerts />
          <StatGrid>
            <StatCard icon={IconCourses} label="Total Courses" value={dashboard.totalCourses} />
            <StatCard icon={IconStudents} label="Total Students" value={dashboard.totalStudents} />
            <StatCard icon={IconPayments} label="Total Revenue" value={formatCurrency(dashboard.totalRevenue)} />
            <StatCard icon={IconEnrollments} label="Pending Payments" value={dashboard.pendingPayments} />
          </StatGrid>

          <AnnouncementEditor />

          <div className={styles.panels}>
            <DashboardPanel
              title="Latest Enrollments"
              viewAllHref="/admin/enrollments"
              columns={enrollmentColumns}
              rows={dashboard.recentEnrollments}
              emptyLabel="No enrollments yet."
            />
            <DashboardPanel
              title="Latest Payments"
              viewAllHref="/admin/payments"
              columns={paymentColumns}
              rows={dashboard.recentPayments}
              emptyLabel="No payments yet."
            />
          </div>
        </div>
      )}
    </QueryState>
  );
}
