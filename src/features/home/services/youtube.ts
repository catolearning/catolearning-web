import type { YouTubeChannel } from '@/features/home/types';
import { http } from '@/api/http';

export const getYouTubeChannel = () => http.get<YouTubeChannel>('/youtube');
