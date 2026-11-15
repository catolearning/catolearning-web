import { ApiError } from '@/api/errors';
import type { RenderedEmail } from '@/features/marketing/types';
import { checkPlaceholders, isTemplateKind, sampleEmail } from '@/server/emailTemplates';
import { parseBody, route } from '@/server/guard';
import { templateFields } from '@/server/schemas';

// The email as students would get it, with sample values, while the admin types. A placeholder
// this email doesn't have comes back as `problem` rather than an error, so the preview keeps working.
export const POST = route<{ kind: string }>(
  async (req, { params }): Promise<RenderedEmail & { problem: string | null }> => {
    if (!isTemplateKind(params.kind)) throw new ApiError(404, 'No such email');
    const fields = await parseBody(req, templateFields.partial());
    const full = { subject: ' ', preheader: '', heading: '', body: ' ', buttonLabel: 'Open', ...fields };
    let problem: string | null = null;
    try {
      checkPlaceholders(params.kind, full);
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    const email = sampleEmail(params.kind, full);
    return { subject: email.subject, html: email.html, problem };
  },
  { roles: ['admin'] }
);
