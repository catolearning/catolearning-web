import type { BinEntry, BinKind } from '@/features/bin/types';
import { http } from '@/api/http';

export const listBin = () => http.get<BinEntry[]>('/bin');

/** 409 with the reason when it can't go back (a clash, or what it belonged to is gone). */
export const restoreBinItem = (id: string) => http.post<{ kind: BinKind; label: string }>(`/bin/${id}/restore`);

/** Deletes it for good, with its files on Bunny. */
export const purgeBinItem = (id: string) => http.delete(`/bin/${id}`);

export const emptyBin = () => http.delete('/bin');
