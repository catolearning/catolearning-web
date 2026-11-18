import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as service from '@/features/tickets/services/tickets';
import type { TicketBoard, TicketInput, TicketStatus } from '@/features/tickets/types';
import { isClosedStatus } from '@/shared/tickets';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

// Others move cards too, so the board refreshes every half minute while it's open.
export const useTicketBoard = (enabled = true) => useQuery({ queryKey: keys.tickets.board, queryFn: service.getBoard, refetchInterval: 30_000, enabled });

const AFFECTED = [keys.tickets.all];

/** One ticket's comments and history, for its drawer (refreshed while open, as others comment). */
export const useTicket = (id: string | null) =>
  useQuery({ queryKey: keys.tickets.detail(id ?? ''), queryFn: () => service.getTicket(id!), enabled: Boolean(id), refetchInterval: 20_000 });

export const useAddComment = () => useApiMutation(({ ticketId, body }: { ticketId: string; body: string }) => service.addComment(ticketId, body), AFFECTED);

export const useDeleteComment = () =>
  useApiMutation(({ ticketId, commentId }: { ticketId: string; commentId: string }) => service.deleteComment(ticketId, commentId), AFFECTED);

export const useCreateTicket = () => useApiMutation((input: TicketInput) => service.createTicket(input), AFFECTED);

export const useUpdateTicket = () => useApiMutation(({ id, input }: { id: string; input: Partial<TicketInput> }) => service.updateTicket(id, input), AFFECTED);

export const useDeleteTicket = () => useApiMutation((id: string) => service.deleteTicket(id), [...AFFECTED, keys.bin.all]);

/** The board as it looks once a card is moved: used at once, so a dropped card doesn't jump back. */
function withMove(board: TicketBoard, id: string, status: TicketStatus, index: number): TicketBoard {
  const moving = board.tickets.find((t) => t._id === id);
  if (!moving) return board;
  const column = board.tickets.filter((t) => t.status === status && t._id !== id).sort((a, b) => a.position - b.position);
  column.splice(Math.min(index, column.length), 0, {
    ...moving,
    status,
    closedAt: isClosedStatus(status) ? (moving.status === status ? moving.closedAt : new Date().toISOString()) : null,
  });
  const placed = new Map(column.map((t, position) => [t._id, { ...t, position }]));
  return { ...board, tickets: board.tickets.map((t) => placed.get(t._id) ?? t) };
}

export function useMoveTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, index }: { id: string; status: TicketStatus; index: number }) => service.moveTicket(id, status, index),
    onMutate: async ({ id, status, index }) => {
      await queryClient.cancelQueries({ queryKey: keys.tickets.board });
      const before = queryClient.getQueryData<TicketBoard>(keys.tickets.board);
      if (before) queryClient.setQueryData(keys.tickets.board, withMove(before, id, status, index));
      return { before };
    },
    // Put it back if the server refused.
    onError: (_error, _vars, context) => context?.before && queryClient.setQueryData(keys.tickets.board, context.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.tickets.all }),
  });
}
