'use client';

import { useAdminDashboard } from '@/features/dashboard/queries/dashboard';
import { formatCurrency } from '@/shared/lib/format';
import QueryState from '@/shared/ui/QueryState';
import StatCard, { StatGrid } from '@/features/dashboard/components/StatCard';
import DashboardPanel, { type DashboardColumn } from '@/features/dashboard/components/DashboardPanel';
import PersonCell from '@/shared/data-table/PersonCell';
import { IconCourses, IconStudents, IconPayments, IconEnrollments } from '@/shared/ui/icons';
import { PaymentStatusBadge, type Enrollment, type Payment } from '@/features/enrollments';
import { AnnouncementEditor, HomeVideosEditor } from '@/features/home';
import { AdminAlerts } from '@/features/system';
import styles from './AdminDashboardView.module.css';

const enrollmentColumns: DashboardColumn<Enrollment>[] = [
  { key: 'student', label: 'Student', width: '40%', render: (e) => <PersonCell imageUrl={e.student?.imageUrl} name={e.student?.name ?? 'Unknown'} /> },
  { key: 'course', label: 'Course', width: '60%', muted: true, render: (e) => e.course?.courseTitle ?? 'Unknown course' },
];

const paymentColumns: DashboardColumn<Payment>[] = [
  { key: 'student', label: 'Student', width: '40%', render: (p) => p.student?.name ?? 'Unknown' },
  { key: 'amount', label: 'Amount', width: '30%', muted: true, nowrap: true, render: (p) => formatCurrency(p.amount) },
  { key: 'status', label: 'Status', width: '30%', render: (p) => <PaymentStatusBadge status={p.status} /> },
];

export default function AdminDashboardView() {
  const dashboardQuery = useAdminDashboard();

  return (
    <QueryState queries={[dashboardQuery]}>
      {(dashboard) => (
        <div className={styles.page}>
          <AdminAlerts />
          <StatGrid>
            <StatCard icon={IconCourses} label="Total courses" value={dashboard.totalCourses} href="/admin/courses" />
            <StatCard icon={IconStudents} label="Total students" value={dashboard.totalStudents} href="/admin/students" />
            <StatCard icon={IconPayments} label="Total revenue" value={formatCurrency(dashboard.totalRevenue)} href="/admin/payments" />
            <StatCard icon={IconEnrollments} label="Pending payments" value={dashboard.pendingPayments} href="/admin/follow-ups" />
          </StatGrid>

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

          {/* Set now and then, so below the numbers and recent activity people come here for. */}
          <AnnouncementEditor />
          <HomeVideosEditor />
        </div>
      )}
    </QueryState>
  );
}
