import { useQuery } from '@tanstack/react-query';
import * as educatorsService from '@/features/people/services/educators';
import type { EducatorInput, EducatorTeamInput } from '@/features/people/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Educator names/avatars are embedded on courses.
const AFFECTED = [keys.educators.all, keys.courses.all];

export const useEducators = () => useQuery({ queryKey: keys.educators.list, queryFn: educatorsService.listEducators });

export const useCreateEducator = () => useApiMutation((input: EducatorInput) => educatorsService.createEducator(input), AFFECTED);

export const useUpdateEducator = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<EducatorInput> }) => educatorsService.updateEducator(id, input), AFFECTED);

export const useDeleteEducator = () => useApiMutation(educatorsService.deleteEducator, AFFECTED);

// A team changes its members' rows (their Team column) and what they see in their panels.
const TEAM_AFFECTED = [keys.educators.all, keys.educatorPanel.all];

export const useEducatorTeams = () => useQuery({ queryKey: keys.educators.teams, queryFn: educatorsService.listTeams });
export const useCreateTeam = () => useApiMutation((input: EducatorTeamInput) => educatorsService.createTeam(input), TEAM_AFFECTED);
export const useUpdateTeam = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<EducatorTeamInput> }) => educatorsService.updateTeam(id, input), TEAM_AFFECTED);
export const useDeleteTeam = () => useApiMutation(educatorsService.deleteTeam, TEAM_AFFECTED);
