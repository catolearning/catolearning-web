import { useQuery } from '@tanstack/react-query';
import * as homeVideosService from '@/features/home/services/homeVideos';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export const useHomeVideos = () => useQuery({ queryKey: keys.homeVideos, queryFn: homeVideosService.getHomeVideos });

export const useSaveHomeVideos = () => useApiMutation(homeVideosService.saveHomeVideos, [keys.homeVideos]);
