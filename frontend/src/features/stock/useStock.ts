import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/features/auth/api';
import { isUnanswered } from '@/shared/http';
import { newUuid } from '@/shared/newUuid';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { getStock, type NewReservation, release, type Reservation, reserve } from './api';

const STOCK = ['stock'];
const REQUESTS = ['reserve-requests'];

/** When it is not waiting, it never got an answer. */
type Request = { asked: NewReservation; isWaiting: boolean };
const NONE: Record<string, Request | null> = {};

export function useStock(session: Session) {
  const { data: stock, ...rest } = useLiveQuery({
    queryKey: STOCK,
    queryFn: ({ signal }) => getStock(session, signal),
  });
  return { stock, ...rest };
}

/**
 * The request for this product that has no answer yet, or never got one. It is not kept in the page, because someone can
 * open another page and come back.
 */
function useRequest(sku: string) {
  const client = useQueryClient();
  const { data: request } = useQuery({
    queryKey: REQUESTS,
    queryFn: skipToken,
    initialData: NONE,
    gcTime: Infinity,
    select: (requests) => requests[sku] ?? null,
  });
  const change = (update: (now: Request | null) => Request | null) =>
    client.setQueryData<typeof NONE>(REQUESTS, (all) => ({ ...all, [sku]: update(all?.[sku] ?? null) }));
  return {
    request,
    send: (asked: NewReservation) => void change(() => ({ asked, isWaiting: true })),
    stopWaiting: () => void change((now) => now && { ...now, isWaiting: false }),
    forget: () => void change(() => null),
  };
}

/** Stays waiting until the new stock is loaded too, also when it fails. */
export function useReserve(session: Session, sku: string, onReserved: (request: NewReservation) => void) {
  const refreshStock = useRefreshStock();
  const { request, send, stopWaiting, forget } = useRequest(sku);

  const reserving = useMutation({
    onMutate: send,
    mutationFn: async (asked: NewReservation) => {
      const reservation = await reserve(session, asked);
      if (reservation.status !== 'ACTIVE') {
        // An earlier try did work, but that reservation has ended since. Reserving again needs a new key.
        const again = { ...asked, key: newUuid() };
        send(again);
        await reserve(session, again);
      }
    },
    onSuccess: (_, asked) => onReserved(asked),
    onSettled: async (_, error) => {
      await refreshStock();
      // The server may have done it without us hearing about it. Sending exactly the same again is safe.
      if (error && isUnanswered(error)) stopWaiting();
      else forget();
    },
  });
  return { reserving, request, isWaiting: reserving.isPending || request?.isWaiting === true };
}

/** Stays pending until the new stock is loaded too, also when it fails. */
export function useRelease(session: Session, onReleased: () => void) {
  const refreshStock = useRefreshStock();
  return useMutation({
    mutationFn: ({ id }: Reservation) => release(session, id),
    onSuccess: onReleased,
    onSettled: refreshStock,
  });
}

function useRefreshStock() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: STOCK });
}
