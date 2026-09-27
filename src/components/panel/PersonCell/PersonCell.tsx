import Image from 'next/image';
import styles from './PersonCell.module.css';

// Small round avatar + name, for table cells. The avatar is skipped when
// `imageUrl` is empty (e.g. a record whose student was deleted).
interface PersonCellProps {
  imageUrl?: string | null;
  name: string;
  alt?: string;
}

export default function PersonCell({ imageUrl, name, alt = name }: PersonCellProps) {
  return (
    <div className={styles.cell}>
      {imageUrl && <Image src={imageUrl} alt={alt} width={28} height={28} className={styles.avatar} />}
      <span className={styles.name}>{name}</span>
    </div>
  );
}
