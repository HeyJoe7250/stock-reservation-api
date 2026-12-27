import { useCallback, useDeferredValue, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { GhostRows } from '@/components/GhostRows';
import { SearchField } from '@/components/SearchField';
import { StockLegend } from '@/components/StockBar';
import { Switch } from '@/components/Switch';
import type { Session } from '@/features/auth/api';
import type { Stock } from './api';
import styles from './ProductList.module.css';
import { ProductCard } from './ProductCard';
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
    <>
      <h2 className="sr-only">Products</h2>
      <div className={styles.tools}>
        <SearchField
          ref={searchField}
          label="Search products"
          placeholder="Search name or SKU"
          value={search}
          onChange={(text) => changeFilters({ search: text })}
        />
        <Switch
          label="Show"
          toggleOnPhone
          options={[
            { name: 'all', text: 'All' },
            { name: 'low', text: 'Low stock', count: stock?.products.filter(isLow).length },
          ]}
          chosen={lowOnly ? 'low' : 'all'}
          onChoose={(name) => changeFilters({ lowOnly: name === 'low' && !lowOnly })}
        />
        <div className={styles.legend}><StockLegend /></div>
      </div>

      <ul aria-label="Products" className={styles.products}>
        {!stock && <GhostRows count={8} />}
        {shown.map((product) => (
          <ProductCard
            key={product.sku}
            session={session}
            product={product}
            yours={yourUnits(stock!.reservations, product)}
            isDown={isDown}
            onBusy={setBusy}
            onReserve={keepInList}
            onReserved={onReserved}
          />
        ))}
      </ul>

      {stock && shown.length === 0 && (
        <EmptyState
          icon="stock"
          text={
            search.trim()
              ? `No ${lowOnly ? 'low stock ' : ''}product matches “${search.trim()}”.`
              : 'No product is low on stock.'
          }
        >
          <Button look="secondary" onClick={showAll}>Show all products</Button>
        </EmptyState>
      )}
    </>
  );
}
