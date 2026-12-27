import { type ReactNode, useId } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { GhostRows } from '@/components/GhostRows';
import type { IconName } from '@/components/Icon';
import { formatDuration } from '@/shared/formatTime';
import { personName } from '@/shared/personName';
import { useKeepFocus } from '@/shared/useKeepFocus';
import { useNow } from '@/shared/useNow';
import { MAX_JOBS } from './useWork';
import { type Job, type Kind, type Row, TEXTS, type Work } from './work';
import { WorkLine } from './WorkLine';
import styles from './WorkList.module.css';

type Props = {
  kind: Kind;
  icon: IconName;
  /** Undefined while it is loading. */
  work?: Work;
  hasMore: boolean;
  openId?: string;
  onOpen: (orderId: string) => void;
};

/** What you are picking, what waits, and what others are picking. */
export function WorkList({ kind, icon, work, hasMore, openId, onOpen }: Props) {
  const now = useNow();
  const keepFocus = useKeepFocus<HTMLDivElement>();
  const { title, gone, empty } = TEXTS[kind];

  const age = (since: string) => formatDuration(now - Date.parse(since));
  const line = (row: Row<Pick<Job, 'orderId' | 'externalOrderId' | 'items'>>, end: string) => (
    <WorkLine key={row.item.orderId} row={row} end={end} isOpen={row.item.orderId === openId} onOpen={onOpen} />
  );

  return (
    <div {...keepFocus} className={styles.list}>
      {!work && <ul><GhostRows count={5} /></ul>}
      {work && work.mine.length > 0 && (
        <Group title="You are picking">
          {work.mine.map((row) => line(row, row.isGone ? 'Picked' : age(row.item.createdAt)))}
        </Group>
      )}
      {work && work.waiting.length > 0 && (
        <Group title={title}>
          {work.waiting.map((row) => line(row, row.isGone ? gone : age(row.item.before?.at ?? row.item.createdAt)))}
        </Group>
      )}
      {hasMore && <p className={`${styles.more} small muted`}>Showing the oldest {MAX_JOBS}</p>}
      {work?.waiting.every(({ isGone }) => isGone) && <EmptyState icon={icon} text={empty} />}
      {work && work.others.length > 0 && (
        <Group title="Being picked by others">
          {work.others.map((row) => line(row, row.isGone ? 'Picked' : personName(row.item.worker ?? '')))}
        </Group>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section>
      <h2 id={id}>{title}</h2>
      <ul aria-labelledby={id}>{children}</ul>
    </section>
  );
}
