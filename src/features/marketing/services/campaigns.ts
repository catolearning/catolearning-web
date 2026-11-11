import type { Campaign, CampaignDetail, CampaignInput, CampaignSpend, CampaignSpendInput } from '@/features/marketing/types';
import type { BinReceipt } from '@/features/bin';
import { http } from '@/api/http';

export const listCampaigns = () => http.get<Campaign[]>('/campaigns');

export const getCampaign = (id: string) => http.get<CampaignDetail>(`/campaigns/${id}`);

export const createCampaign = (input: CampaignInput) => http.post<Campaign>('/campaigns', input);

export const updateCampaign = (id: string, input: Partial<CampaignInput>) => http.patch<Campaign>(`/campaigns/${id}`, input);

export const deleteCampaign = (id: string) => http.delete<BinReceipt>(`/campaigns/${id}`);

export const addSpend = (campaignId: string, input: CampaignSpendInput) => http.post<CampaignSpend>(`/campaigns/${campaignId}/spends`, input);

export const deleteSpend = (campaignId: string, spendId: string) => http.delete(`/campaigns/${campaignId}/spends/${spendId}`);

/** A visit that arrived by a campaign's link. */
export const recordVisit = (campaign: string) => http.post<void>('/campaign-visits', { campaign });
