import type { ComponentProps, ReactNode } from 'react';
import type { PaletteStatus } from '@/features/tests/lib/examState';
import cx from '@/shared/lib/cx';
import styles from './StatusChip.module.css';

type StatusChipProps = Omit<ComponentProps<'button'>, 'children'> & {
  status: PaletteStatus;
  children?: ReactNode;
  /** palette: question buttons; legend: the counts above them; icon: the instructions page. */
  size?: 'palette' | 'legend' | 'icon';
};

// The NTA question-status symbols, drawn in CSS: a grey rounded box (not
// visited), an orange-red tab (not answered), a green tab (answered), a
// glossy purple circle (marked for review), and that circle with a green
// badge (answered and marked, which is evaluated). A button when clickable.
export default function StatusChip({ status, children, size = 'palette', className, onClick, ...rest }: StatusChipProps) {
  const classes = cx(styles.chip, styles[status], styles[size], className);
  return onClick ? (
    <button type="button" className={classes} onClick={onClick} {...rest}>
      {children}
    </button>
  ) : (
    <span className={classes}>{children}</span>
  );
}
