import { useRef } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { GhostRows } from '@/components/GhostRows';
import type { Session } from '@/features/auth/api';
import { ProductCard } from './ProductCard';
import styles from './ProductList.module.css';
import { ProductPages } from './ProductPages';
import { ProductTools } from './ProductTools';
import { isSameFilter, type ProductFilter, yourUnits } from './stock';
import type { useProductFilter } from './useProductFilter';
import type { Stock } from './useStock';

type Props = {
  session: Session;
  /** What to show, and how to change that. */
  view: ReturnType<typeof useProductFilter>;
  /** Undefined while it is loading. */
  stock?: Stock;
  lowCount?: number;
  /** No reserving while the server is down. */
  isDown: boolean;
  onReserved: (message: string) => void;
};

export function ProductList({ session, view, stock, lowCount, isDown, onReserved }: Props) {
  const searchField = useRef<HTMLInputElement>(null);
  const { filter, searchText, typeSearch, change, goTo, keepInList } = view;

  function showAll() {
    change({ search: '', lowOnly: false });
    searchField.current?.focus();
  }

  return (
    <>
      <h2 className="sr-only">Products</h2>
      <ProductTools
        searchText={searchText}
        lowOnly={filter.lowOnly}
        lowCount={lowCount}
        searchField={searchField}
        onType={typeSearch}
        onChange={change}
      />

      <ul aria-label="Products" className={styles.products}>
        {!stock && <GhostRows count={8} />}
        {stock?.products.items.map((product) => (
          <ProductCard
            key={product.sku}
            session={session}
            product={product}
            yours={yourUnits(stock.reservations, product)}
            isDown={isDown}
            onReserve={keepInList}
            onReserved={onReserved}
          />
        ))}
      </ul>

      {stock && stock.products.items.length > 0 && (
        <div className={styles.pages}>
          <ProductPages
            products={stock.products}
            isDown={isDown}
            isWaiting={!isSameFilter(stock.filter, filter)}
            onGoTo={goTo}
          />
        </div>
      )}
      {stock?.products.items.length === 0 && (
        <EmptyState
          icon="stock"
          text={nothingFound(stock.filter)}
        >
          <Button look="secondary" onClick={showAll}>Show all products</Button>
        </EmptyState>
      )}
    </>
  );
}

function nothingFound({ search, lowOnly }: ProductFilter) {
  return search.trim()
    ? `No ${lowOnly ? 'low stock ' : ''}product matches “${search.trim()}”.`
    : 'No product is low on stock.';
}
