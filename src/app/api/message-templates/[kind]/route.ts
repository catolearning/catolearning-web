import { ApiError } from '@/api/errors';
import { prisma } from '@/server/db';
import { checkPlaceholders, isTemplateKind, listTemplates } from '@/server/emailTemplates';
import { parseBody, route } from '@/server/guard';
import { templateFields } from '@/server/schemas';

type Params = { kind: string };

const kindOf = (kind: string) => {
  if (!isTemplateKind(kind)) throw new ApiError(404, 'No such email');
  return kind;
};
const one = async (kind: string) => (await listTemplates()).find((t) => t.kind === kind)!;

// Saves the admin's wording; the next email of this kind uses it.
export const PUT = route<Params>(
  async (req, { params }) => {
    const kind = kindOf(params.kind);
    const fields = await parseBody(req, templateFields);
    checkPlaceholders(kind, fields);
    await prisma.messageTemplate.upsert({ where: { kind }, create: { kind, ...fields }, update: fields });
    return one(kind);
  },
  { roles: ['admin'] }
);

// Back to the default wording.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    const kind = kindOf(params.kind);
    await prisma.messageTemplate.deleteMany({ where: { kind } });
    return one(kind);
  },
  { roles: ['admin'] }
);
