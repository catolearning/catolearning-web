import { removeEnrollment, updateEnrollment } from '@/server/adminEnrollments';
import { parseBody, route } from '@/server/guard';
import { enrollmentPatch } from '@/server/schemas';

type Params = { id: string };

// `id` is an enrollment's id, or `series_<paymentId>` for a test series place.
export const PATCH = route<Params>(async (req, { params }) => updateEnrollment(params.id, await parseBody(req, enrollmentPatch)), { roles: ['admin'] });

export const DELETE = route<Params>(async (_req, { params }) => removeEnrollment(params.id), { roles: ['admin'] });
