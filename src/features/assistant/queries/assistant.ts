import { useQuery } from '@tanstack/react-query';
import * as service from '@/features/assistant/services/assistant';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

export const useAssistant = () => useQuery({ queryKey: keys.assistant.overview, queryFn: service.getOverview });

/** While the assistant is still adding to it, or it's running, the page keeps up by itself. */
export const useAssistantChange = (id: string) =>
  useQuery({
    queryKey: keys.assistant.change(id),
    queryFn: () => service.getChange(id),
    refetchInterval: (query) => (['draft', 'running'].includes(query.state.data?.status ?? '') ? 4000 : false),
  });

// An approved change can touch anything in the panel, so everything on screen refreshes.
export const useApproveChange = () => useApiMutation(service.approveChange, [[]]);
export const useRejectChange = () => useApiMutation(service.rejectChange, [keys.assistant.all]);
export const useDisconnect = () => useApiMutation(service.disconnect, [keys.assistant.all]);

export const useConnectRequest = (request: Record<string, string>) =>
  useQuery({ queryKey: keys.assistant.connect(JSON.stringify(request)), queryFn: () => service.checkConnectRequest(request), retry: false });
export const useAnswerConnectRequest = () => useApiMutation(service.answerConnectRequest, [keys.assistant.all]);
