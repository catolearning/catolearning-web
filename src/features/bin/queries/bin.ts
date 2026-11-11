import { useQuery } from '@tanstack/react-query';
import * as service from '@/features/bin/services/bin';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// A restore can bring back anything the Bin holds, so every list it could reappear in refreshes.
const RESTORE_AFFECTED = [
  keys.bin.all,
  keys.courses.all,
  keys.mockTests.all,
  keys.attempts.all,
  keys.videos.all,
  keys.libraries.all,
  keys.files.all,
  keys.fileCollections.all,
  keys.educators.all,
  keys.testimonials,
  keys.coupons.all,
  keys.campaigns.all,
  keys.bundles.all,
  keys.payments.all,
  keys.dashboard.all,
];

export const useBin = () => useQuery({ queryKey: keys.bin.list, queryFn: service.listBin });

export const useRestoreBinItem = () => useApiMutation(service.restoreBinItem, RESTORE_AFFECTED);

export const usePurgeBinItem = () => useApiMutation(service.purgeBinItem, [keys.bin.all]);

export const useEmptyBin = () => useApiMutation(service.emptyBin, [keys.bin.all]);
