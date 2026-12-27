import styles from './Switch.module.css';

type Props<Name extends string> = {
  label: string;
  options: { name: Name; text: string; count?: number }[];
  /** Undefined when something else is chosen. */
  chosen?: Name;
  onChoose: (name: Name) => void;
  /** A phone only has room for the second choice. Pressing it again must go back to the first one. */
  toggleOnPhone?: boolean;
  disabled?: boolean;
};

/** Two or three choices, of which one is on. */
export function Switch<Name extends string>(props: Props<Name>) {
  const { label, options, chosen, onChoose, toggleOnPhone = false, disabled = false } = props;
  return (
    <div role="group" aria-label={label} className={`${styles.switch} ${toggleOnPhone ? styles.toggle : ''}`}>
      {options.map(({ name, text, count }) => (
        <button
          key={name}
          type="button"
          aria-pressed={name === chosen}
          disabled={disabled}
          onClick={() => onChoose(name)}
        >
          {text}{count !== undefined && <> <span>{count}</span></>}
        </button>
      ))}
    </div>
  );
}
