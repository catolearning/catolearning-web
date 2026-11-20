import { duplicateStudyMaterial, materialCourses } from '@/server/materialDuplicate';
import { parseBody, route } from '@/server/guard';
import { materialDuplicateInput } from '@/server/schemas';

type Params = { id: string };

// What the Duplicate window shows: the study material's title, and the courses whose students get it (the copy can go with them too).
export const GET = route<Params>(async (_req, { params }) => materialCourses(params.id), { roles: ['admin'] });

// A new draft copy of the study material (src/server/materialDuplicate.ts); the original is untouched.
export const POST = route<Params>(
  async (req, { params }) => {
    const { title, includeCourses } = await parseBody(req, materialDuplicateInput);
    return { _id: await duplicateStudyMaterial(params.id, { title, includeCourses }) };
  },
  { roles: ['admin'] }
);
