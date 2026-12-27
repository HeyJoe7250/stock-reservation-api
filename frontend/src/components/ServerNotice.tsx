import { useState } from 'react';
import { formatTime } from '@/shared/formatTime';
import { Button } from './Button';
import styles from './ServerNotice.module.css';

type Props = {
  /** When the data on the page was loaded, or 0 when there is none yet. */
  updatedAt: number;
  onRetry: () => Promise<unknown>;
};

export function ServerNotice({ updatedAt, onRetry }: Props) {
  const [trying, setTrying] = useState(false);

  async function retry() {
    setTrying(true);
    await onRetry();
    setTrying(false);
  }

  return (
    <div role="alert" className={styles.notice}>
      <p>
        <strong>The server is not answering.</strong>{' '}
        {updatedAt > 0
          ? `This page was loaded ${formatTime(updatedAt)} and may have changed. The buttons work again when the server is back.`
          : 'The page appears here when the server is back.'}
      </p>
      <Button look="secondary" waiting={trying} onClick={retry}>Try again</Button>
    </div>
  );
}
