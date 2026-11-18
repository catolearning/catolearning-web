import { route } from '@/server/guard';
import { courseAnalytics } from '@/server/lessonAnalytics';
import { assertOwnCourse, educatorIdFor } from '@/server/educatorScope';

// The admin's lesson analytics, for one of the educator's own courses: views, retention and completion
// rates. Not how many students are enrolled (the owner's choice), so no counts that would give it away.
export const GET = route<{ id: string }>(
  async (req, { params, caller }) => {
    await assertOwnCourse(educatorIdFor(caller, req), params.id);
    const data = await courseAnalytics(params.id);
    return { ...data, students: null, lessons: data.lessons.map((l) => ({ ...l, completed: null })) };
  },
  { roles: ['educator', 'admin'] }
);
