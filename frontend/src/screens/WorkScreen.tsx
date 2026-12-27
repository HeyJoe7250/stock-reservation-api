import { useState } from 'react';
import { ServerNotice } from '@/components/ServerNotice';
import type { Session } from '@/features/auth/api';
import { useChosenOrder } from '@/features/work/useChosenOrder';
import { type Outcome, useWork } from '@/features/work/useWork';
import { type Job, type Kind, TEXTS } from '@/features/work/work';
import { WorkAction } from '@/features/work/WorkAction';
import { WorkList } from '@/features/work/WorkList';
import { WorkPanel } from '@/features/work/WorkPanel';
import { PageLayout } from '@/layouts/PageLayout';
import { SplitLayout } from '@/layouts/SplitLayout';
import { PACK, PICK, SHIP } from '@/pages';
import { useBriefly } from '@/shared/useBriefly';
import { useSecondTap } from '@/shared/useSecondTap';

const PAGES = { pick: PICK, pack: PACK, ship: SHIP };

/** The page to pick, to pack or to ship. They work the same. */
export function WorkScreen({ session, kind }: { session: Session; kind: Kind }) {
  const { name, icon } = PAGES[kind];
  const { work, hasMore, isDown, updatedAt, refresh } = useWork(session, kind);
  const { chosen, chosenId, isOpen, markedId, open, close, leave } = useChosenOrder(work);
  const [lost, setLost] = useState<{ orderId: string; text: string }>();
  const [message, showMessage] = useBriefly<string>(4000);
  const secondTap = useSecondTap(chosenId, chosen?.group);

  function finish({ orderId, externalOrderId }: Pick<Job, 'orderId' | 'externalOrderId'>, result: string) {
    leave(orderId);
    secondTap.ignore();
    showMessage(`${externalOrderId}: ${result}`);
  }

  function finishJob(job: Pick<Job, 'orderId' | 'externalOrderId'>, { started, lostTo }: Outcome) {
    if (lostTo) {
      const text = `${lostTo}. ${TEXTS[kind].ifLost}`;
      setLost({ orderId: job.orderId, text });
      showMessage(`${job.externalOrderId}: ${text}`);
    } else if (started) {
      // This order stays, now with the button to finish it.
      showMessage(`${job.externalOrderId}: Picking`);
    } else {
      finish(job, TEXTS[kind].gone);
    }
  }

  return (
    <PageLayout
      title={name}
      notice={isDown && <ServerNotice updatedAt={updatedAt} onRetry={refresh} />}
      message={work ? message : 'Loading work'}
    >
      <SplitLayout
        side={
          <WorkPanel
            kind={kind}
            icon={icon}
            chosen={chosen}
            isOpen={isOpen}
            onClose={() => chosenId && close(chosenId)}
            guard={secondTap.guard}
            lost={lost?.orderId === chosenId ? lost?.text : undefined}
          >
            {chosen && (
              <WorkAction
                key={chosenId}
                session={session}
                kind={kind}
                chosen={chosen}
                isDown={isDown}
                onDone={(outcome) => finishJob(chosen.row.item, outcome)}
                onFinished={() => finish(chosen.row.item, 'Picked')}
              />
            )}
          </WorkPanel>
        }
      >
        <WorkList kind={kind} icon={icon} work={work} hasMore={hasMore} openId={markedId} onOpen={open} />
      </SplitLayout>
    </PageLayout>
  );
}
