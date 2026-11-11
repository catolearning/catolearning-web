import { useQuery } from '@tanstack/react-query';
import * as campaignsService from '@/features/marketing/services/campaigns';
import type { CampaignInput, CampaignSpendInput } from '@/features/marketing/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

const AFFECTED = [keys.campaigns.all];

// Sign-ups and sales come from all over the app, so the numbers refetch on every visit.
export const useCampaigns = () => useQuery({ queryKey: keys.campaigns.list, queryFn: campaignsService.listCampaigns, refetchOnMount: 'always' });

export const useCampaign = (id: string) => useQuery({ queryKey: keys.campaigns.detail(id), queryFn: () => campaignsService.getCampaign(id), refetchOnMount: 'always' });

export const useCreateCampaign = () => useApiMutation((input: CampaignInput) => campaignsService.createCampaign(input), AFFECTED);

export const useUpdateCampaign = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<CampaignInput> }) => campaignsService.updateCampaign(id, input), AFFECTED);

export const useDeleteCampaign = () => useApiMutation(campaignsService.deleteCampaign, [...AFFECTED, keys.bin.all]);

export const useAddSpend = () =>
  useApiMutation(({ campaignId, input }: { campaignId: string; input: CampaignSpendInput }) => campaignsService.addSpend(campaignId, input), AFFECTED);

export const useDeleteSpend = () =>
  useApiMutation(({ campaignId, spendId }: { campaignId: string; spendId: string }) => campaignsService.deleteSpend(campaignId, spendId), AFFECTED);

// Fire and forget: nothing on screen depends on it.
export const useRecordVisit = () => useApiMutation(campaignsService.recordVisit, []);
