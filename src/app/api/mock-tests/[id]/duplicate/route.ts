import { duplicateMockTest, mockTestDuplicateInfo } from '@/server/mockTestDuplicate';
import { parseBody, route } from '@/server/guard';
import { mockTestDuplicateInput } from '@/server/schemas';

type Params = { id: string };

// What the Duplicate window shows: the test's title (proposed changes can't be duplicated).
export const GET = route<Params>(async (_req, { params }) => mockTestDuplicateInfo(params.id), { roles: ['admin'] });

// A new draft copy of the test with its sections and questions (src/server/mockTestDuplicate.ts); the original is untouched.
export const POST = route<Params>(
  async (req, { params }) => {
    const { title } = await parseBody(req, mockTestDuplicateInput);
    return { _id: await duplicateMockTest(params.id, { title }) };
  },
  { roles: ['admin'] }
);
