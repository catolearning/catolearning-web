import { parseBody, route } from '@/server/guard';
import { announceCourse } from '@/server/messaging';
import { announcementInput } from '@/server/schemas';

// Tells opted-in students about a course by email and/or WhatsApp; sending carries on in the background.
export const POST = route(async (req) => announceCourse(await parseBody(req, announcementInput)), { roles: ['admin'] });
