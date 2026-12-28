import { type QueryFunction, type QueryKey, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

const REFRESH_EVERY_MS = 5000;

type Options<Data> = {
  queryKey: QueryKey;
  queryFn: QueryFunction<Data>;
  enabled?: boolean;
  gcTime?: number;
  /** With a new key, everything stays as it was with the key before it, until there is an answer. */
  keepLast?: boolean;
};

/** Data that other people change too, so it is loaded again every few seconds. */
export function useLiveQuery<Data>({ keepLast = false, ...options }: Options<Data>) {
  const { data, isError, errorUpdateCount, dataUpdatedAt, refetch } = useQuery<Data>({
    ...options,
    refetchInterval: REFRESH_EVERY_MS,
  });
  // Before the first answer, every new try starts as "loading" again. It is still down.
  const latest = {
    data,
    updatedAt: dataUpdatedAt,
    isDown: isError || (data === undefined && errorUpdateCount > 0),
  };
  const [last, setLast] = useState(latest);
  const shown = keepLast && data === undefined ? { ...last, isDown: latest.isDown || last.isDown } : latest;
  if (keepLast && (shown.data !== last.data || shown.updatedAt !== last.updatedAt || shown.isDown !== last.isDown)) {
    setLast(shown);
  }
  return {
    /** Undefined until it has loaded for the first time. */
    data: shown.data,
    isDown: shown.isDown,
    updatedAt: shown.updatedAt,
    refresh: refetch,
  };
}
