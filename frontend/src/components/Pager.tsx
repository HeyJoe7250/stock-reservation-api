import { Button } from './Button';
import styles from './Pager.module.css';

type Props = {
  /** What is on this page, for example "21 to 40 of 303". */
  text: string;
  /** Everything fits on one page. */
  isOnlyPage: boolean;
  page: number;
  /** Undefined on the last page. */
  nextPage?: number;
  isDown: boolean;
  /** Another page is on its way. */
  isWaiting?: boolean;
  onGoTo: (page: number) => void;
};

/** Below a long list: where you are, and the way to the other pages. */
export function Pager({ text, isOnlyPage, page, nextPage, isDown, isWaiting, onGoTo }: Props) {
  return (
    <div className={styles.pages}>
      <p className="small muted">{text}</p>
      {!isOnlyPage && (
        <>
          <Button
            look="secondary"
            disabled={isDown || page === 0}
            waiting={isWaiting}
            onClick={() => onGoTo(page - 1)}
          >
            Previous
          </Button>
          <Button
            look="secondary"
            disabled={isDown || nextPage === undefined}
            waiting={isWaiting}
            onClick={() => onGoTo(nextPage!)}
          >
            Next
          </Button>
        </>
      )}
    </div>
  );
}
