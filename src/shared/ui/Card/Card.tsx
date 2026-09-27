import type { ComponentPropsWithoutRef, ElementType } from 'react';
import cx from '@/shared/lib/cx';
import styles from './Card.module.css';

type CardProps = ComponentPropsWithoutRef<'div'> & {
  as?: ElementType;
  /** none | md (24px) */
  padding?: 'none' | 'md';
};

// White bordered surface used for panels, tables and forms.
export default function Card({ as: Tag = 'div', padding = 'none', className, ...rest }: CardProps) {
  return <Tag className={cx(styles.card, padding === 'md' && styles.padded, className)} {...rest} />;
}
