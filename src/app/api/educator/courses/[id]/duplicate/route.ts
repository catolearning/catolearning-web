import { duplicateCourse } from '@/server/courseDuplicate';
import { parseBody, route } from '@/server/guard';
import { assertOwnCourse, educatorIdFor } from '@/server/educatorScope';
import { courseDuplicateInput } from '@/server/schemas';

// An educator copies one of their courses (one they teach, main or co) into a new draft of their own:
// free until an admin prices it, and reviewed like any of their drafts. Series stay the admins'.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => {
    const educatorId = educatorIdFor(caller, req);
    await assertOwnCourse(educatorId, params.id);
    const { title } = await parseBody(req, courseDuplicateInput);
    return { _id: await duplicateCourse(params.id, { title, by: { admin: false, educatorId } }) };
  },
  { roles: ['educator'] }
);
