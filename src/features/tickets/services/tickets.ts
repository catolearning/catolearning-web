import { http } from '@/api/http';
import type { BinReceipt } from '@/features/bin';
import type { Ticket, TicketBoard, TicketComment, TicketDetail, TicketInput, TicketStatus } from '@/features/tickets/types';

export const getBoard = () => http.get<TicketBoard>('/tickets');

export const getTicket = (id: string) => http.get<TicketDetail>(`/tickets/${id}`);

export const createTicket = (input: TicketInput) => http.post<Ticket>('/tickets', input);

export const updateTicket = (id: string, input: Partial<TicketInput>) => http.patch<Ticket>(`/tickets/${id}`, input);

/** Into a column at a place in it (0 is the top). */
export const moveTicket = (id: string, status: TicketStatus, index: number) => http.post<Ticket>(`/tickets/${id}/move`, { status, index });

export const deleteTicket = (id: string) => http.delete<BinReceipt>(`/tickets/${id}`);

export const addComment = (ticketId: string, body: string) => http.post<TicketComment>(`/tickets/${ticketId}/comments`, { body });

export const deleteComment = (ticketId: string, commentId: string) => http.delete(`/tickets/${ticketId}/comments/${commentId}`);
