import styles from './ProgressRing.module.css';

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// A small circular progress meter with the percentage inside.
export default function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <span className={styles.ring} role="img" aria-label={label}>
      <svg viewBox="0 0 36 36" width={36} height={36} aria-hidden="true">
        <circle cx="18" cy="18" r={RADIUS} className={styles.track} />
        <circle
          cx="18"
          cy="18"
          r={RADIUS}
          className={styles.fill}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - clamped / 100)}
          transform="rotate(-90 18 18)"
        />
      </svg>
      <span className={styles.value} aria-hidden="true">
        {clamped === 100 ? '✓' : `${clamped}`}
      </span>
    </span>
  );
}
