import { route } from '@/server/guard';
import { testsOwnedBy } from '@/server/mockTestAccess';

// The paid tests the caller can take (bought, in a bought series, or with their courses)
// and the series they bought, so the mock test pages show Start rather than Buy.
// Free tests aren't listed: anyone signed in can take them.
export const GET = route(async (_req, { caller }) => (caller!.role === 'student' ? testsOwnedBy(caller!.id) : { testIds: [], seriesIds: [], liveSeriesIds: [] }));
