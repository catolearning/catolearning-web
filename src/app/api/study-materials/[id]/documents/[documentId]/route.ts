import { ApiError } from '@/api/errors';
import { readDocument } from '@/server/bunnyStorage';
import { route } from '@/server/guard';
import { assertCanReadMaterialDocument } from '@/server/studyMaterials';
import { LESSON_DOCUMENT_HEADER } from '@/shared/lib/constants';

type Params = { id: string; documentId: string };

// Streams one of a study material's PDFs from Bunny Storage to the protected viewer: for its owners,
// material staff, and anyone signed in for a free preview. Nothing is cached, and opening the URL
// directly (a new tab, a download link) is refused, so the browser's own PDF viewer, with its
// download button, never shows it.
export const GET = route<Params>(
  async (req, { params, caller }) => {
    const dest = req.headers.get('sec-fetch-dest');
    if (req.headers.get(LESSON_DOCUMENT_HEADER) !== 'view' || (dest && dest !== 'empty')) throw new ApiError(404, 'Not found');
    await assertCanReadMaterialDocument(caller, params.id, params.documentId);
    const file = await readDocument(params.documentId);
    return new Response(file.body, {
      headers: {
        'Content-Type': 'application/pdf',
        ...(file.headers.get('content-length') && { 'Content-Length': file.headers.get('content-length')! }),
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  },
  { public: true }
);
