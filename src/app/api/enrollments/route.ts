import { createEnrollment, listEnrollments, listEnrollmentsPage } from '@/server/adminEnrollments';
import { pageRequest } from '@/server/paging';
import { parseBody, route } from '@/server/guard';
import { enrollmentInput } from '@/server/schemas';

// Course enrollments and test series places, each recorded with its payment: every one, or (with
// ?page=) one page, searched and filtered by the server.
export const GET = route(
  async (req) => {
    const paging = pageRequest(req);
    return paging ? listEnrollmentsPage(paging) : listEnrollments();
  },
  { roles: ['admin'] }
);

export const POST = route(async (req) => createEnrollment(await parseBody(req, enrollmentInput)), { roles: ['admin'] });
