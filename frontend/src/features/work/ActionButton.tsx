import { Button } from '@/components/Button';

type Props = {
  text: string;
  waitingText: string;
  action: { isPending: boolean; isError: boolean };
  disabled: boolean;
  onClick: () => void;
};

/** Says itself how it went, so nothing around it moves. */
export function ActionButton({ text, waitingText, action, ...rest }: Props) {
  const hasFailed = action.isError && !action.isPending;
  return (
    <Button look={hasFailed ? 'warning' : 'primary'} waiting={action.isPending} {...rest}>
      {action.isPending ? waitingText : hasFailed ? 'No answer, try again' : text}
    </Button>
  );
}
