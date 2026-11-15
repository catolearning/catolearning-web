import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { emailReady, sendEmail } from '@/server/email';
import { checkPlaceholders, isTemplateKind, sampleEmail } from '@/server/emailTemplates';
import { parseBody, route } from '@/server/guard';
import { templateFields } from '@/server/schemas';

// Sends the wording being edited, with sample values, to the admin's own address, to see it in a
// real inbox. Not logged as a student message.
export const POST = route<{ kind: string }>(
  async (req, { params, caller }) => {
    if (!isTemplateKind(params.kind)) throw new ApiError(404, 'No such email');
    if (!emailReady()) throw new ApiError(503, 'Email is not set up');
    const fields = await parseBody(req, templateFields);
    checkPlaceholders(params.kind, fields);
    const me = await prisma.user.findUniqueOrThrow({ where: { id: caller!.id }, select: { email: true } });
    const email = sampleEmail(params.kind, fields, me.email);
    const result = await sendEmail({ ...email, subject: `[Test] ${email.subject}` });
    if (!result.ok) throw new ApiError(502, result.error);
    return { sentTo: me.email };
  },
  { roles: ['admin'] }
);
