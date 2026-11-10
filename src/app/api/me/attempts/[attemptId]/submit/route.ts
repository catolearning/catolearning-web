import { route } from '@/server/guard';
import { ownAttempt, submitAttempt } from '@/server/mockTests';
import { toAttemptDetail } from '@/server/serializers';

type Params = { attemptId: string };

// Grades and closes the attempt. Safe to call twice (the second changes nothing).
export const POST = route<Params>(async (_req, { params, caller }) => {
  await ownAttempt(params.attemptId, caller!.id);
  await submitAttempt(params.attemptId);
  return toAttemptDetail(params.attemptId);
});
