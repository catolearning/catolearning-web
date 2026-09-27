import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

// useMutation plus the one thing every mutation here needs: refreshing the
// resources it changed. `invalidates` lists resource roots (keys.x.all) —
// e.g. a checkout touches enrollments, payments, courses and the dashboard.
export function useApiMutation<TData, TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  invalidates: readonly QueryKey[]
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(invalidates.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
