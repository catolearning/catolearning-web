import { useQuery } from '@tanstack/react-query';
import * as bundlesService from '@/features/courses/services/bundles';
import { useAuth } from '@/features/auth';
import type { BundleInput } from '@/features/courses/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Bundles are priced per student (courses they own come off), so the caller is in the key.
export function useBundles() {
  const { user } = useAuth();
  return useQuery({ queryKey: [...keys.bundles.list, user?._id], queryFn: () => bundlesService.listBundles() });
}

export function useBundlesWithCourse(courseId: string) {
  const { user } = useAuth();
  return useQuery({ queryKey: [...keys.bundles.withCourse(courseId), user?._id], queryFn: () => bundlesService.listBundles(courseId) });
}

export function useBundle(idOrSlug: string) {
  const { user } = useAuth();
  return useQuery({ queryKey: [...keys.bundles.detail(idOrSlug), user?._id], queryFn: () => bundlesService.getBundle(idOrSlug), enabled: Boolean(idOrSlug) });
}

// Publishing or editing a bundle changes what the storefront shows.
const AFFECTED = [keys.bundles.all, keys.courses.all];

export const useCreateBundle = () => useApiMutation((input: BundleInput) => bundlesService.createBundle(input), AFFECTED);

export const useUpdateBundle = () => useApiMutation(({ id, input }: { id: string; input: Partial<BundleInput> }) => bundlesService.updateBundle(id, input), AFFECTED);

export const useDeleteBundle = () => useApiMutation(bundlesService.deleteBundle, [...AFFECTED, keys.bin.all, keys.payments.all]);
