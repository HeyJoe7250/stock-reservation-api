import type { Session } from '../features/auth/api';
import { ProductList } from '../features/stock/ProductList';
import { ReservationPanel } from '../features/stock/ReservationPanel';
import { ServerNotice } from '../features/stock/ServerNotice';
import { useStock } from '../features/stock/useStock';
import { AppLayout } from '../layouts/AppLayout';
import { useBriefly } from '../shared/useBriefly';

const FEW_PRODUCTS = 6;

type Props = { session: Session; onLogOut: () => void };

export function StockScreen({ session, onLogOut }: Props) {
  const { stock, isDown, updatedAt, refresh } = useStock(session);
  const [message, showMessage] = useBriefly<string>(4000);

  return (
    <AppLayout
      username={session.username}
      onLogOut={onLogOut}
      roomy={!stock || stock.products.length <= FEW_PRODUCTS}
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      side={
        <ReservationPanel session={session} stock={stock} isDown={isDown} message={message} onReleased={showMessage} />
      }
    >
      <ProductList session={session} stock={stock} isDown={isDown} onReserved={showMessage} />
      <p role="status" className="sr-only">{stock ? message : 'Loading products'}</p>
    </AppLayout>
  );
}
