import { useRef, useState } from 'react';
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
  const searchField = useRef<HTMLInputElement>(null);
  const { search, lowOnly, keep } = filters;
  const shown = findProducts(stock?.products ?? [], filters);

  function showAll() {
    setFilters(NO_FILTERS);
    searchField.current?.focus();
  }

  return (
    <div className={styles.products}>
      <div className={styles.head}>
        <div className={styles.tools}>
          <SearchField
            ref={searchField}
            label="Search products"
            placeholder="Name or SKU"
            value={search}
            onChange={(text) => setFilters({ search: text, lowOnly, keep: [] })}
          />
          <Button
            look="secondary"
            aria-pressed={lowOnly}
            onClick={() => setFilters({ search, lowOnly: !lowOnly, keep: [] })}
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
            onReserve={() => setFilters({ ...filters, keep: [...keep, product.sku] })}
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
