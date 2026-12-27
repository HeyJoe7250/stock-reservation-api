import styles from './Face.module.css';

const LOOKS = [styles.violet, styles.blue, styles.amber, styles.pink, styles.green];

/** Always the same colour for the same name. */
function lookOf(name: string) {
  let number = 0;
  for (const letter of name.toLowerCase()) number = (number * 3 + letter.charCodeAt(0)) % LOOKS.length;
  return LOOKS[number];
}

/** A round picture with the first letter of a name. A name of several words is a system, not a person. */
export function Face({ name, big = false }: { name: string; big?: boolean }) {
  const words = name.split(' ');
  const look = words.length > 1 ? styles.system : lookOf(name);
  return (
    <span className={`${styles.face} ${look} ${big ? styles.big : ''}`} aria-hidden="true">
      {words.map((word) => word.charAt(0).toUpperCase()).join('').slice(0, 2)}
    </span>
  );
}
