import type { Session } from '@/features/auth/api';
import { ActionButton } from './ActionButton';
import { type Outcome, useDoJob } from './useWork';
import { type Job, type Kind, TEXTS } from './work';

type Props = {
  session: Session;
  kind: Kind;
  job: Job;
  isDown: boolean;
  onDone: (outcome: Outcome) => void;
};

/** The one thing to do with an order that waits: start picking it, or mark it as packed or shipped. */
export function JobAction({ session, kind, job, isDown, onDone }: Props) {
  const doJob = useDoJob(session, kind, onDone);
  const { button, waiting } = TEXTS[kind];
  return (
    <ActionButton
      text={button}
      waitingText={waiting}
      action={doJob}
      disabled={isDown}
      onClick={() => doJob.mutate(job)}
    />
  );
}
