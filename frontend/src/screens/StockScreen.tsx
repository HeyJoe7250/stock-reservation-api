import { ServerNotice } from '@/components/ServerNotice';
import type { Session } from '@/features/auth/api';
import { ProductList } from '@/features/stock/ProductList';
import { useProductFilter } from '@/features/stock/useProductFilter';
import { useLowStockCount, useStock } from '@/features/stock/useStock';
import { PageLayout } from '@/layouts/PageLayout';
import { STOCK } from '@/pages';
import { useBriefly } from '@/shared/useBriefly';

export function StockScreen({ session }: { session: Session }) {
  const view = useProductFilter();
  const { data: stock, isDown, updatedAt, refresh } = useStock(session, view.filter, view.keep);
  const { data: lowCount } = useLowStockCount(session);
  const [message, showMessage] = useBriefly<string>(4000);

  return (
    <PageLayout
      title={STOCK.name}
      line="Units you reserve are held for 15 minutes."
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      message={stock ? message : 'Loading products'}
    >
      <ProductList
        session={session}
        view={view}
        stock={stock}
        lowCount={lowCount}
        isDown={isDown}
        onReserved={showMessage}
      />
    </PageLayout>
  );
}
