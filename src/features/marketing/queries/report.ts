import { useQuery } from '@tanstack/react-query';
import { getMarketingReport } from '@/features/marketing/services/report';
import { keys } from '@/shared/query/keys';

// Sign-ups and payments come from all over the app, so the report is
// refetched on every visit rather than invalidated by each of those writes.
export const useMarketingReport = (days: string) =>
  useQuery({ queryKey: keys.marketing.report(days), queryFn: () => getMarketingReport(days), refetchOnMount: 'always' });
