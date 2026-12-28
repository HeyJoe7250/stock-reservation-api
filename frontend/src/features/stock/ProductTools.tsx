import type { Ref } from 'react';
import { SearchField } from '@/components/SearchField';
import { StockLegend } from '@/components/StockBar';
import { Switch } from '@/components/Switch';
import styles from './ProductTools.module.css';
import { MAX_SEARCH, type ProductFilter } from './stock';

type Props = {
  /** What is in the search field. */
  searchText: string;
  lowOnly: boolean;
  /** Undefined while it is loading. */
  lowCount?: number;
  searchField: Ref<HTMLInputElement>;
  onType: (text: string) => void;
  onChange: (change: Partial<ProductFilter>) => void;
};

/** Above the products: which ones to show, and what the colours mean. */
export function ProductTools({ searchText, lowOnly, lowCount, searchField, onType, onChange }: Props) {
  return (
    <div className={styles.tools}>
      <SearchField
        ref={searchField}
        label="Search products"
        placeholder="Search name or SKU"
        maxLength={MAX_SEARCH}
        value={searchText}
        onChange={onType}
      />
      <Switch
        label="Show"
        toggleOnPhone
        options={[
          { name: 'all', text: 'All' },
          { name: 'low', text: 'Low stock', count: lowCount },
        ]}
        chosen={lowOnly ? 'low' : 'all'}
        onChoose={(name) => onChange({ lowOnly: name === 'low' && !lowOnly })}
      />
      <div className={styles.legend}><StockLegend /></div>
    </div>
  );
}
