import { educatorIdFor } from '@/server/educatorScope';
import { route } from '@/server/guard';
import { revisionFor } from '@/server/testReview';

// "Make changes" to a published test: the educator's private working copy (made the first time), to edit and submit.
export const POST = route<{ id: string }>(
  async (req, { params, caller }) => ({ _id: await revisionFor(educatorIdFor(caller, req), params.id) }),
  { roles: ['educator'] }
);
