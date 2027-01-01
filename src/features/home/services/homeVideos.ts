import type { HomeVideo, HomeVideoInput } from '@/features/home/types';
import { http } from '@/api/http';

/** The home page's free lessons, the main one first. */
export const getHomeVideos = () => http.get<HomeVideo[]>('/home-videos');

export const saveHomeVideos = (videos: HomeVideoInput[]) => http.put<HomeVideo[]>('/home-videos', { videos });
