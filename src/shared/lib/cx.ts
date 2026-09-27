// Joins class names, dropping falsy entries — for conditional/variant classes
// from CSS Modules: cx(styles.btn, active && styles.active, className).
export default function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
