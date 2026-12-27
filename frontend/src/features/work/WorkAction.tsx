import type { Session } from '@/features/auth/api';
import { readToken } from '@/features/auth/token';
import { FinishAction } from './FinishAction';
import { JobAction } from './JobAction';
import type { Outcome } from './useWork';
import type { Found, Kind } from './work';

type Props = {
  session: Session;
  kind: Kind;
  chosen: Found;
  isDown: boolean;
  onDone: (outcome: Outcome) => void;
  onFinished: () => void;
};

/** The button of the chosen order, if this person can do something with it. */
export function WorkAction({ session, kind, chosen: { group, row }, isDown, onDone, onFinished }: Props) {
  if (row.isGone) return null;
  if (group === 'waiting') {
    return <JobAction session={session} kind={kind} job={row.item} isDown={isDown} onDone={onDone} />;
  }
  const canFinish = group === 'mine' || readToken(session.token).role === 'Supervisor';
  return canFinish && <FinishAction session={session} task={row.item} isDown={isDown} onFinished={onFinished} />;
}
