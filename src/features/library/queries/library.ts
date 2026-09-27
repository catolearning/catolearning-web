import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as librariesService from '@/features/library/services/libraries';
import * as videosService from '@/features/library/services/videos';
import type { UploadedVideo, VideoFilters } from '@/features/library/services/videos';
import type { Library, VideoPatch } from '@/features/library/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Libraries hold ordered video ids, so any write to either can change both.
const AFFECTED = [keys.libraries.all, keys.videos.all];

export const useLibraries = (educatorId?: string) =>
  useQuery({ queryKey: keys.libraries.list(educatorId), queryFn: () => librariesService.listLibraries({ educatorId }) });

export const useLibrary = (id: string) => useQuery({ queryKey: keys.libraries.detail(id), queryFn: () => librariesService.getLibrary(id) });

export const useVideos = (filters: VideoFilters = {}) =>
  useQuery({ queryKey: keys.videos.list(filters), queryFn: () => videosService.listVideos(filters) });

export const useVideoAnalytics = (videoId: string) =>
  useQuery({ queryKey: keys.videos.analytics(videoId), queryFn: () => videosService.getVideoAnalytics(videoId) });

export const useCreateLibrary = () =>
  useApiMutation((input: Pick<Library, 'educatorId' | 'name'>) => librariesService.createLibrary(input), AFFECTED);

export const useUpdateLibrary = () =>
  useApiMutation(
    ({ id, patch }: { id: string; patch: Partial<Pick<Library, 'name' | 'videoIds'>> }) => librariesService.updateLibrary(id, patch),
    AFFECTED
  );

// Drag-to-reorder applies instantly (optimistic) so the dropped card doesn't
// snap back for a round trip; rolls back if the save fails.
export function useReorderLibrary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, videoIds }: { id: string; videoIds: string[] }) => librariesService.updateLibrary(id, { videoIds }),
    onMutate: async ({ id, videoIds }) => {
      const queryKey = keys.libraries.detail(id);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Library | null>(queryKey);
      if (previous) queryClient.setQueryData(queryKey, { ...previous, videoIds });
      return { previous };
    },
    onError: (_error, { id }, context) => queryClient.setQueryData(keys.libraries.detail(id), context?.previous),
    onSettled: () => Promise.all(AFFECTED.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

export const useDeleteLibrary = () => useApiMutation(librariesService.deleteLibrary, AFFECTED);

export const useAddVideoToLibrary = () =>
  useApiMutation(({ libraryId, upload }: { libraryId: string; upload: UploadedVideo }) => videosService.addVideoToLibrary(libraryId, upload), AFFECTED);

export const useUpdateVideo = () =>
  useApiMutation(({ id, patch }: { id: string; patch: VideoPatch }) => videosService.updateVideo(id, patch), AFFECTED);

export const useDeleteVideo = () => useApiMutation(videosService.deleteVideo, AFFECTED);
