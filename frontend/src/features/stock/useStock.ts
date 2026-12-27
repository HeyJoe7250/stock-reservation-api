import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { isUnanswered } from '../../shared/http';
import { newUuid } from '../../shared/newUuid';
import type { Session } from '../auth/api';
import { getStock, type NewReservation, release, type Reservation, reserve } from './api';

const STOCK = ['stock'];
const REFRESH_EVERY_MS = 5000;

export function useStock(session: Session) {
  const { data, isError, errorUpdateCount, dataUpdatedAt, refetch } = useQuery({
    queryKey: STOCK,
    queryFn: ({ signal }) => getStock(session, signal),
    refetchInterval: REFRESH_EVERY_MS,
  });
  return {
    /** Undefined until it has loaded for the first time. */
    stock: data,
    // Before the first answer, every new try starts as "loading" again. It is still down.
    isDown: isError || (!data && errorUpdateCount > 0),
    updatedAt: dataUpdatedAt,
    refresh: refetch,
  };
}

/** Stays pending until the new stock is loaded too, also when it fails. */
export function useReserve(session: Session, onReserved: () => void) {
  const refreshStock = useRefreshStock();
  // The server may have done this without us hearing about it. Sending exactly the same again is safe.
  const [unanswered, setUnanswered] = useState<NewReservation | null>(null);

  const reserving = useMutation({
    mutationFn: async (request: NewReservation) => {
      let sent = request;
      try {
        const reservation = await reserve(session, sent);
        if (reservation.status !== 'ACTIVE') {
          // An earlier try did work, but that reservation has ended since. Reserving again needs a new key.
          sent = { ...request, key: newUuid() };
          await reserve(session, sent);
        }
      } catch (error) {
        setUnanswered(isUnanswered(error) ? sent : null);
        throw error;
      }
    },
    onSuccess: onReserved,
    onSettled: async (_, error) => {
      await refreshStock();
      if (!error) setUnanswered(null);
    },
  });
  return { reserving, unanswered };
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
