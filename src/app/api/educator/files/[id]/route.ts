import { z } from 'zod';
import { prisma } from '@/server/db';
import { editableFile } from '@/server/educatorMedia';
import { educatorIdFor } from '@/server/educatorScope';
import { assertFileUnused, fileUsage, refreshLessonsUsingFile } from '@/server/fileLibrary';
import { parseBody, route } from '@/server/guard';
import { libraryFileInclude, toLibraryFile } from '@/server/serializers';
import { binFile } from '@/server/bin';

type Params = { id: string };

// Renames one of the educator's own PDFs (lessons showing it follow).
export const PATCH = route<Params>(
  async (req, { params, caller }) => {
    const file = await editableFile(educatorIdFor(caller, req), params.id);
    const { title } = await parseBody(req, z.object({ title: z.string().trim().min(1, 'Give the file a title').max(200) }));
    const row = await prisma.libraryFile.update({ where: { id: file.id }, data: { title }, include: libraryFileInclude });
    await refreshLessonsUsingFile(row);
    return toLibraryFile(row, await fileUsage());
  },
  { roles: ['educator'] }
);

// Refused while a lesson shows it. To the Bin, where admins can restore it for 7 days.
export const DELETE = route<Params>(
  async (req, { params, caller }) => {
    const file = await editableFile(educatorIdFor(caller, req), params.id);
    await assertFileUnused(file.id);
    return binFile(file.id, caller);
  },
  { roles: ['educator'] }
);
