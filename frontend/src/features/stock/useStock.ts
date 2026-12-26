import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session } from '../auth/api';
import { getStock, release, type Reservation, reserve } from './api';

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

type NewReservation = { sku: string; quantity: number };

/** Stays pending until the new stock is loaded too, also when it fails. */
export function useReserve(session: Session, onReserved: () => void) {
  const refreshStock = useRefreshStock();
  return useMutation({
    mutationFn: ({ sku, quantity }: NewReservation) => reserve(session, sku, quantity),
    onSuccess: onReserved,
    onSettled: refreshStock,
  });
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
