'use client';

import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import Spinner from '../Spinner';
import ErrorState from '../ErrorState';

type AnyQuery = Pick<UseQueryResult<unknown>, 'data' | 'error' | 'isPending' | 'refetch'>;
type LoadedData<Q extends readonly AnyQuery[]> = { [K in keyof Q]: Exclude<Q[K]['data'], undefined> };

interface QueryStateProps<Q extends readonly AnyQuery[]> {
  queries: readonly [...Q];
  children: (...data: LoadedData<Q>) => ReactNode;
  spinnerSize?: 'sm' | 'lg';
  /** Shown while loading instead of the spinner: the page's shape in Skeleton blocks, so nothing jumps. */
  skeleton?: ReactNode;
}

// The one place loading and error UI is decided for data-driven views:
// a spinner until every query has data, an error (with retry) if any
// failed, otherwise children called with each query's data in order.
//   <QueryState queries={[courseQuery, educatorsQuery]}>
//     {(course, educators) => …}
//   </QueryState>
export default function QueryState<Q extends readonly AnyQuery[]>({ queries, children, spinnerSize, skeleton }: QueryStateProps<Q>) {
  const failed = queries.filter((q) => q.error);
  if (failed.length > 0) {
    const message = failed[0].error instanceof Error ? failed[0].error.message : undefined;
    return <ErrorState message={message} onRetry={() => failed.forEach((q) => q.refetch())} />;
  }
  if (queries.some((q) => q.isPending)) return skeleton ?? <Spinner size={spinnerSize} />;
  return children(...(queries.map((q) => q.data) as LoadedData<Q>));
}
