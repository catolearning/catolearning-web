import { useQuery } from '@tanstack/react-query';
import { getYouTubeChannel } from '@/features/home/services/youtube';
import { keys } from '@/shared/query/keys';

// The server caches the feed for an hour, so there's no point asking sooner.
export const useYouTubeChannel = () => useQuery({ queryKey: keys.youtube, queryFn: getYouTubeChannel, staleTime: 60 * 60 * 1000 });
