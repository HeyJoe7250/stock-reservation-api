import { useCallback, useDeferredValue, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ColumnHeads } from '../../components/ColumnHeads';
import { GhostRows } from '../../components/GhostRows';
import { SearchField } from '../../components/SearchField';
import { StockLegend } from '../../components/StockBar';
import type { Session } from '../auth/api';
import type { Stock } from './api';
import styles from './ProductList.module.css';
import { ProductRow } from './ProductRow';
import { findProducts, isLow, yourUnits } from './stock';

type Props = {
  session: Session;
  /** Undefined while it is loading. */
  stock?: Stock;
  /** No reserving while the server is down. */
  isDown: boolean;
  onReserved: (message: string) => void;
};

const NO_FILTERS = { search: '', lowOnly: false, keep: [] as string[] };

export function ProductList({ session, stock, isDown, onReserved }: Props) {
  const [filters, setFilters] = useState(NO_FILTERS);
  // Products with a request that is not answered yet. They stay visible until it is.
  const busy = useRef(new Set<string>());
  const searchField = useRef<HTMLInputElement>(null);
  const { search, lowOnly } = filters;
  // A long list may follow a moment later, so typing in the search field never waits for it.
  const shown = findProducts(stock?.products ?? [], useDeferredValue(filters));

  const keepInList = useCallback((sku: string) => setFilters((now) => ({ ...now, keep: [...now.keep, sku] })), []);

  const setBusy = useCallback((sku: string, isBusy: boolean) => {
    if (isBusy) busy.current.add(sku);
    else busy.current.delete(sku);
  }, []);

  function changeFilters(change: { search?: string; lowOnly?: boolean }) {
    setFilters({ search, lowOnly, ...change, keep: [...busy.current] });
  }

  function showAll() {
    setFilters(NO_FILTERS);
    searchField.current?.focus();
  }

  return (
    <div className={styles.products}>
      <h2 className="sr-only">Products</h2>
      <div className={styles.head}>
        <div className={styles.tools}>
          <SearchField
            ref={searchField}
            label="Search products"
            placeholder="Name or SKU"
            value={search}
            onChange={(text) => changeFilters({ search: text })}
          />
          <Button
            look="secondary"
            aria-pressed={lowOnly}
            onClick={() => changeFilters({ lowOnly: !lowOnly })}
          >
            Low stock <span className={styles.lowCount}>{stock?.products.filter(isLow).length}</span>
          </Button>
        </div>
        <ColumnHeads className={styles.columns}>
          <span>Product</span>
          <span>Available</span>
          <span>Total</span>
          <StockLegend />
        </ColumnHeads>
      </div>

      <ul aria-label="Products">
        {!stock && <GhostRows count={3} />}
        {shown.map((product) => (
          <ProductRow
            key={product.sku}
            session={session}
            product={product}
            yours={yourUnits(stock!.reservations, product.sku)}
            isDown={isDown}
            onBusy={setBusy}
            onReserve={keepInList}
            onReserved={onReserved}
          />
        ))}
      </ul>

      {stock && shown.length === 0 && (
        <div className={styles.noMatch}>
          <p>
            {search.trim()
              ? `No ${lowOnly ? 'low stock ' : ''}product matches “${search.trim()}”.`
              : 'No product is low on stock.'}
          </p>
          <Button look="secondary" onClick={showAll}>Show all products</Button>
        </div>
      )}
    </div>
  );
}
