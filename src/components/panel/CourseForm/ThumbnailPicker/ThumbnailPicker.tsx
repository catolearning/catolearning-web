import cx from '@/shared/lib/cx';
import styles from './ThumbnailPicker.module.css';

// Quick-pick swatches for a course thumbnail; the chosen one is outlined.
export default function ThumbnailPicker({ options, value, onChange }: { options: string[]; value: string; onChange: (src: string) => void }) {
  return (
    <div className={styles.swatches}>
      {options.map((src) => (
        <button type="button" key={src} onClick={() => onChange(src)} className={cx(styles.swatch, value === src && styles.selected)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- quick-pick swatch, not a course-facing image */}
          <img src={src} alt="" className={styles.image} />
        </button>
      ))}
    </div>
  );
}
