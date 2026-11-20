import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import * as service from '@/features/materials/services/materials';
import type { StudyMaterialInput } from '@/features/materials/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export const useStudyMaterials = () => {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.studyMaterials.list(role), queryFn: service.listStudyMaterials });
};

export const useStudyMaterial = (idOrSlug: string) => {
  const { role } = useAuth();
  return useQuery({ queryKey: keys.studyMaterials.detail(idOrSlug, role), queryFn: () => service.getStudyMaterial(idOrSlug) });
};

/** Which published study materials the signed-in student has; nothing for visitors. */
export function useMyStudyMaterials() {
  const { user, role } = useAuth();
  const query = useQuery({ queryKey: keys.studyMaterials.mine(user?._id), queryFn: service.getMyStudyMaterials, enabled: role === 'student' });
  const owned = new Set(query.data?.materialIds);
  return { ...query, owns: (id: string) => owned.has(id) };
}

// Coupons can name study materials, so their pickers change too.
const AFFECTED = [keys.studyMaterials.all, keys.coupons.all];

export const useCreateStudyMaterial = () => useApiMutation((input: StudyMaterialInput) => service.createStudyMaterial(input), AFFECTED);

export const useUpdateStudyMaterial = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<StudyMaterialInput> }) => service.updateStudyMaterial(id, input), AFFECTED);

export const useDeleteStudyMaterial = () => useApiMutation((id: string) => service.deleteStudyMaterial(id), [...AFFECTED, keys.bin.all]);

export const useMaterialDuplicateInfo = (id: string, enabled: boolean) =>
  useQuery({ queryKey: keys.studyMaterials.duplicateInfo(id), queryFn: () => service.getMaterialDuplicateInfo(id), enabled });

export const useDuplicateStudyMaterial = () =>
  useApiMutation(({ id, input }: { id: string; input: { title: string; includeCourses: boolean } }) => service.duplicateStudyMaterial(id, input), AFFECTED);

export const useSaveStudyMaterialOrder = () => useApiMutation((ids: string[]) => service.saveStudyMaterialOrder(ids), [keys.studyMaterials.all]);

// The viewer fetches a PDF once per open and never caches it, so this is a loader, not a query.
export const materialDocumentLoader = (materialId: string, documentId: string) => () => service.fetchMaterialDocument(materialId, documentId);
