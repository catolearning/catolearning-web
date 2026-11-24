import Image from 'next/image';
import cx from '@/shared/lib/cx';
import styles from './TestimonialAvatar.module.css';

// A student's photo (the API sends a default avatar when none was uploaded; the initial is a fallback for an empty one).
// The name is always shown beside it, so the photo needs no alt text of its own.
export default function TestimonialAvatar({ name, image, size, className }: { name: string; image: string; size: number; className?: string }) {
  const box = { width: size, height: size };
  if (image) return <Image className={cx(styles.avatar, className)} src={image} alt="" width={size} height={size} style={box} />;
  return (
    <span className={cx(styles.initial, className)} style={{ ...box, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
