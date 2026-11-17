import { prisma } from '@/server/db';
import { setTeamMembers } from '@/server/educatorTeams';
import { parseBody, route } from '@/server/guard';
import { educatorTeamInput } from '@/server/schemas';
import { educatorTeamInclude, toEducatorTeam } from '@/server/serializers';

// Educator teams share their uploaded videos and PDFs (src/server/educatorMedia.ts). Admins manage them.
export const GET = route(
  async () => (await prisma.educatorTeam.findMany({ include: educatorTeamInclude, orderBy: { createdAt: 'asc' } })).map(toEducatorTeam),
  { roles: ['admin'] }
);

export const POST = route(
  async (req) => {
    const { name, educatorIds } = await parseBody(req, educatorTeamInput);
    const id = await prisma.$transaction(async (tx) => {
      const team = await tx.educatorTeam.create({ data: { name } });
      await setTeamMembers(tx, team.id, educatorIds);
      return team.id;
    });
    return toEducatorTeam(await prisma.educatorTeam.findUniqueOrThrow({ where: { id }, include: educatorTeamInclude }));
  },
  { roles: ['admin'] }
);
