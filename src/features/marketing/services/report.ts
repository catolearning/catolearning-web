import type { MarketingReport } from '@/features/marketing/types';
import { http } from '@/api/http';

/** `days` is a number of days back, or 'all'. */
export const getMarketingReport = (days: string) => http.get<MarketingReport>(`/stats/marketing?days=${encodeURIComponent(days)}`);
