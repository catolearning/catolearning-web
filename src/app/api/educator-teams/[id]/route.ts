import { prisma } from '@/server/db';
import { setTeamMembers } from '@/server/educatorTeams';
import { parseBody, route } from '@/server/guard';
import { educatorTeamInput } from '@/server/schemas';
import { educatorTeamInclude, toEducatorTeam } from '@/server/serializers';

type Params = { id: string };

export const PATCH = route<Params>(
  async (req, { params }) => {
    const { name, educatorIds } = await parseBody(req, educatorTeamInput.partial());
    await prisma.$transaction(async (tx) => {
      if (name) await tx.educatorTeam.update({ where: { id: params.id }, data: { name } });
      if (educatorIds) await setTeamMembers(tx, params.id, educatorIds);
    });
    return toEducatorTeam(await prisma.educatorTeam.findUniqueOrThrow({ where: { id: params.id }, include: educatorTeamInclude }));
  },
  { roles: ['admin'] }
);

// Deleting a team only stops the sharing: every upload stays with its educator, and lessons already
// using a former teammate's video keep it.
export const DELETE = route<Params>(
  async (_req, { params }) => {
    await prisma.educatorTeam.delete({ where: { id: params.id } });
  },
  { roles: ['admin'] }
);
