/** A part of a long list, as the server gives it. The first page is 0. */
export type Page<Item> = { items: Item[]; page: number; totalPages: number; totalItems: number };

// More than the server accepts.
const LAST_PAGE = 1_000_000;

/** The page in the address, which people can change to anything. There it starts at 1, and here at 0. */
export function readPage(text: string | null) {
  const page = Math.trunc(Number(text)) - 1;
  return page > 0 ? Math.min(page, LAST_PAGE) : 0;
}

export const pageAfter = ({ page, totalPages }: Page<unknown>) => (page + 1 < totalPages ? page + 1 : undefined);

/** The part of an address after the "?", without the values that are missing. */
export function toQuery(values: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined) query.set(name, String(value));
  }
  return query;
}
