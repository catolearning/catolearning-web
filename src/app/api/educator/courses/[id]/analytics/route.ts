import { route } from '@/server/guard';
import { courseAnalytics } from '@/server/lessonAnalytics';
import { assertOwnCourse, educatorIdFor } from '@/server/educatorScope';

// The admin's lesson analytics, for one of the educator's own courses: views, retention and completion counts.
export const GET = route<{ id: string }>(
  async (req, { params, caller }) => {
    await assertOwnCourse(educatorIdFor(caller, req), params.id);
    return courseAnalytics(params.id);
  },
  { roles: ['educator', 'admin'] }
);
