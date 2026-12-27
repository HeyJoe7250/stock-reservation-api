import { useState } from 'react';
import { Button } from '@/components/Button';
import { Question } from '@/components/Question';
import type { Session } from '@/features/auth/api';
import { personName } from '@/shared/personName';
import { ActionButton } from './ActionButton';
import type { Task } from './api';
import { useFinishPicking } from './useWork';

type Props = { session: Session; task: Task; isDown: boolean; onFinished: () => void };

/** For an order that is being picked. A supervisor can also finish it for someone who is away, after a question. */
export function FinishAction({ session, task, isDown, onFinished }: Props) {
  const [isAsking, setAsking] = useState(false);
  const finish = useFinishPicking(session, onFinished);
  const action = { waitingText: 'Saving', action: finish, disabled: isDown, onClick: () => finish.mutate(task) };

  if (task.isMine) {
    return <ActionButton text="Done picking" {...action} />;
  }
  const name = personName(task.worker ?? '');
  if (!isAsking) {
    return <Button look="secondary" disabled={isDown} onClick={() => setAsking(true)}>Finish for {name}</Button>;
  }
  return (
    <Question
      title={`Finish this order for ${name}?`}
      buttons={
        <>
          <Button look="secondary" disabled={finish.isPending} onClick={() => setAsking(false)}>Not yet</Button>
          <ActionButton text="Finish" {...action} />
        </>
      }
    >
      <p>Only if every product is collected. You cannot undo this.</p>
    </Question>
  );
}
