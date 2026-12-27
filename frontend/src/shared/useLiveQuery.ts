import { type QueryFunction, type QueryKey, useQuery } from '@tanstack/react-query';

const REFRESH_EVERY_MS = 5000;

type Options<Data> = { queryKey: QueryKey; queryFn: QueryFunction<Data>; enabled?: boolean; gcTime?: number };

/** Data that other people change too, so it is loaded again every few seconds. */
export function useLiveQuery<Data>(options: Options<Data>) {
  const { data, isError, errorUpdateCount, dataUpdatedAt, refetch } = useQuery<Data>({
    ...options,
    refetchInterval: REFRESH_EVERY_MS,
  });
  return {
    /** Undefined until it has loaded for the first time. */
    data,
    // Before the first answer, every new try starts as "loading" again. It is still down.
    isDown: isError || (!data && errorUpdateCount > 0),
    updatedAt: dataUpdatedAt,
    refresh: refetch,
  };
}
