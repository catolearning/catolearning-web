import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as librariesService from '@/features/library/services/libraries';
import * as videosService from '@/features/library/services/videos';
import type { CaptionUpload, UploadedVideo, VideoFilters } from '@/features/library/services/videos';
import type { Library, VideoPatch } from '@/features/library/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Libraries hold ordered video ids, so any write to either can change both.
const AFFECTED = [keys.libraries.all, keys.videos.all];
// Video settings are copied onto the lessons using the video.
const VIDEO_AFFECTED = [...AFFECTED, keys.courses.all];

/** `enabled: false` keeps it idle (the educator panel's course editor has no shared library). */
export const useLibraries = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: keys.libraries.list, queryFn: librariesService.listLibraries, enabled });

export const useLibrary = (id: string) => useQuery({ queryKey: keys.libraries.detail(id), queryFn: () => librariesService.getLibrary(id) });

export const useVideos = (filters: VideoFilters = {}, { enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: keys.videos.list(filters), queryFn: () => videosService.listVideos(filters), enabled });

export const useVideoAnalytics = (videoId: string) =>
  useQuery({ queryKey: keys.videos.analytics(videoId), queryFn: () => videosService.getVideoAnalytics(videoId) });

export const useCreateLibrary = () =>
  useApiMutation((input: Pick<Library, 'name'>) => librariesService.createLibrary(input), AFFECTED);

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
  useApiMutation(({ id, patch }: { id: string; patch: VideoPatch }) => videosService.updateVideo(id, patch), VIDEO_AFFECTED);

export const useAddCaption = () =>
  useApiMutation(({ id, caption }: { id: string; caption: CaptionUpload }) => videosService.addCaption(id, caption), VIDEO_AFFECTED);

export const useDeleteCaption = () =>
  useApiMutation(({ id, language }: { id: string; language: string }) => videosService.deleteCaption(id, language), VIDEO_AFFECTED);

export const useDeleteVideo = () => useApiMutation(videosService.deleteVideo, AFFECTED);

// ---- Sharing with educators, and their uploads' approval ------------------

// What an educator can see and use follows these too.
const SHARING_AFFECTED = [keys.libraries.all, keys.videos.all, keys.educatorPanel.all];

export const useLibraryGrants = (id: string) => useQuery({ queryKey: keys.libraries.grants(id), queryFn: () => librariesService.getLibraryGrants(id) });
export const useSetLibraryGrants = () =>
  useApiMutation(({ id, grants }: { id: string; grants: librariesService.CollectionGrant[] }) => librariesService.setLibraryGrants(id, grants), SHARING_AFFECTED);

export const usePendingUploads = () => useQuery({ queryKey: keys.libraries.pending, queryFn: librariesService.getPendingUploads });
export const useReviewVideo = () =>
  useApiMutation(({ id, input }: { id: string; input: librariesService.ApprovalAction }) => librariesService.reviewVideo(id, input), [...SHARING_AFFECTED, keys.courses.all]);
