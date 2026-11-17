import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as mediaService from '@/features/educator/services/media';
import type { UploadedVideo } from '@/features/library';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Their videos and PDFs also show in the admin's Video and File Libraries, and lessons show their names.
const AFFECTED = [keys.educatorPanel.all, keys.libraries.all, keys.videos.all, keys.fileCollections.all, keys.files.all, keys.courses.all];

/** The educator's own videos and PDFs; refetched while any video is still encoding. */
export function useEducatorMedia(as?: string) {
  const { user, role } = useAuth();
  return useQuery({
    queryKey: [...keys.educatorPanel.media(user?._id), as ?? null],
    queryFn: () => mediaService.getMedia(as),
    enabled: role === 'educator' || (role === 'admin' && Boolean(as)),
    refetchInterval: (query) => (query.state.data?.videos.some((v) => v.status === 'uploading' || v.status === 'processing') ? 10_000 : false),
  });
}

export const useRegisterVideo = () => useApiMutation((upload: UploadedVideo) => mediaService.registerVideo(upload), AFFECTED);
export const useRenameVideo = () => useApiMutation(({ id, name }: { id: string; name: string }) => mediaService.renameVideo(id, name), AFFECTED);
export const useDeleteVideo = () => useApiMutation((id: string) => mediaService.deleteVideo(id), AFFECTED);
export const useUploadEducatorFile = () =>
  useApiMutation(({ file, onProgress }: { file: File; onProgress: (percent: number) => void }) => mediaService.uploadFile(file, onProgress), AFFECTED);
export const useRenameFile = () => useApiMutation(({ id, name }: { id: string; name: string }) => mediaService.renameFile(id, name), AFFECTED);
export const useDeleteFile = () => useApiMutation((id: string) => mediaService.deleteFile(id), AFFECTED);
