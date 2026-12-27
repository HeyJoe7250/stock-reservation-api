import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import styles from './IconButton.module.css';

type Props = { icon: IconName; label: string; onClick: () => void };

export function IconButton({ icon, label, onClick }: Props) {
  return (
    <Button look="plain" className={styles.button} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} />
    </Button>
  );
}
