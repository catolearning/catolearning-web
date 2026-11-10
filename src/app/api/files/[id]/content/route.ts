import { ApiError } from '@/api/errors';
import { readDocument } from '@/server/bunnyStorage';
import { prisma } from '@/server/db';
import { route } from '@/server/guard';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

type Params = { id: string };

// Admin preview from the File Library, through the same protected viewer
// students use (and refused the same way when opened as a page).
export const GET = route<Params>(
  async (req, { params }) => {
    const dest = req.headers.get('sec-fetch-dest');
    if (req.headers.get(LESSON_DOCUMENT_HEADER) !== 'view' || (dest && dest !== 'empty')) throw new ApiError(404, 'Not found');
    await prisma.libraryFile.findUniqueOrThrow({ where: { id: params.id }, select: { id: true } });
    const file = await readDocument(params.id);
    return new Response(file.body, {
      headers: {
        'Content-Type': 'application/pdf',
        ...(file.headers.get('content-length') && { 'Content-Length': file.headers.get('content-length')! }),
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  },
  { roles: ['admin'] }
);
