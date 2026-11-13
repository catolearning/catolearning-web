import { createEnrollment, listEnrollments } from '@/server/adminEnrollments';
import { parseBody, route } from '@/server/guard';
import { enrollmentInput } from '@/server/schemas';

// Course enrollments and test series places, each recorded with its payment.
export const GET = route(async () => listEnrollments(), { roles: ['admin'] });

export const POST = route(async (req) => createEnrollment(await parseBody(req, enrollmentInput)), { roles: ['admin'] });
