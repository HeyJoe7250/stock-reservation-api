import { type QueryFilters, skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '@/features/auth/api';
import { isUnanswered } from '@/shared/http';
import { newUuid } from '@/shared/newUuid';
import { useLiveQuery } from '@/shared/useLiveQuery';
import { getReservations, type NewReservation, release, type Reservation, reserve } from './api';
import { STOCK } from './stock';

const REQUESTS = ['reserve-requests'];

/** Stock that the page has asked for and never got before, for example after a search. */
const FIRST_ANSWERS: QueryFilters = {
  queryKey: STOCK,
  type: 'active',
  fetchStatus: 'fetching',
  predicate: ({ state }) => state.data === undefined,
};

/** When it is not waiting, it never got an answer. */
type Request = { asked: NewReservation; isWaiting: boolean };
const NONE: Record<string, Request | null> = {};

export function useReservations(session: Session) {
  return useLiveQuery({
    queryKey: [...STOCK, 'reservations'],
    queryFn: ({ signal }) => getReservations(session, signal),
  });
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

/** Looks up the products with a request that has no answer yet, or never got one. */
export function useUnanswered() {
  const client = useQueryClient();
  return () => {
    const requests = client.getQueryData<typeof NONE>(REQUESTS) ?? NONE;
    return Object.keys(requests).filter((sku) => requests[sku]);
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

/** Loads everything about stock again. Ends when the page has it, also when the page asked for other products since. */
function useRefreshStock() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: STOCK });
  return async () => {
    // It does not know about this change yet, and loading again does not replace it. So load again after it.
    const isOneOnItsWay = client.isFetching(FIRST_ANSWERS) > 0;
    await refresh();
    if (isOneOnItsWay) await refresh();
    while (client.isFetching(FIRST_ANSWERS) > 0) {
      await client.refetchQueries(FIRST_ANSWERS, { cancelRefetch: false });
    }
  };
}
