import { useState } from 'react';
import { Button } from '../../components/Button';
import { formatTime } from '../../shared/formatTime';
import styles from './ServerNotice.module.css';

type Props = {
  /** When the stock on the page was loaded, or 0 if there is none yet. */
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
          ? `This is the stock ${formatTime(updatedAt)} and it may have changed. You can reserve and release again when the server is back.`
          : 'The stock appears here when the server is back.'}
      </p>
      <Button look="secondary" waiting={trying} onClick={retry}>Try again</Button>
    </div>
  );
}
