import type { EnrollmentAlerts } from '@/features/people/types';
import { idList, prisma } from '@/server/db';
import { route } from '@/server/guard';
import { avatarOf } from '@/server/serializers';

// Staff & roles → Enrollment emails: every admin, and how each hears about new enrollments. Full admins
// only (no staff-role rule), like the rest of Staff & roles.
export const GET = route(
  async (): Promise<EnrollmentAlerts> => {
    const [admins, alerts] = await Promise.all([
      prisma.user.findMany({ where: { role: 'admin' }, select: { id: true, name: true, email: true, image: true }, orderBy: { name: 'asc' } }),
      prisma.enrollmentAlert.findMany(),
    ]);
    const byUser = new Map(alerts.map((a) => [a.userId, a]));
    return admins.map((a) => {
      const alert = byUser.get(a.id);
      return {
        _id: a.id,
        name: a.name ?? '',
        email: a.email,
        imageUrl: avatarOf(a.image),
        mode: (alert?.mode as 'instant' | 'daily' | undefined) ?? 'off',
        courseIds: alert ? idList(alert.courseIds) : [],
      };
    });
  },
  { roles: ['admin'] }
);
