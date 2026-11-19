import { route } from '@/server/guard';
import { materialsOwnedBy } from '@/server/studyMaterials';

// The published study materials the signed-in student has (bought, or with one of its courses).
export const GET = route(async (_req, { caller }) => ({ materialIds: await materialsOwnedBy(caller!.id) }));
