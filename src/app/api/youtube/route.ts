import { route } from '@/server/guard';
import { getYouTubeChannel } from '@/server/youtube';

// Public: the home page's YouTube section.
export const GET = route(() => getYouTubeChannel(), { public: true });
