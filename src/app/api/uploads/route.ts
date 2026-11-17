import { ApiError } from '@/api/errors';
import { route } from '@/server/guard';
import { saveImage } from '@/server/uploads';

// One image per request, as multipart form data under "file".
export const POST = route(
  async (req) => {
    const file = (await req.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new ApiError(400, 'Send the image as form data under "file"');
    return saveImage(file);
  },
  // Educators upload their own profile photo (and, later, course images).
  { roles: ['admin', 'educator'] }
);
