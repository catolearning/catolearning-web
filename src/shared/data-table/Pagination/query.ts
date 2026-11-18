import type { RemoteParams } from './useRemoteList';

/** A server-paged list's address: "?page=2&size=50&q=anu&status=paid" (empty values left out). */
export const pageQuery = (params: RemoteParams) =>
  `?${new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (v === '' || v == null ? [] : [[k, String(v)]])))}`;
