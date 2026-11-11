'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/shared/lib/format';
import cx from '@/shared/lib/cx';
import styles from './BuyBar.module.css';

interface BuyBarProps {
  /** What the buyer pays; left out when they already own it. */
  price?: number;
  /** Shown struck through when higher than the price. */
  originalPrice?: number;
  /** Shown once the page's own button has scrolled out of view. */
  visible: boolean;
  /** The button: an action (Enroll) or a link (Go to course). */
  action: { label: string; onClick: () => void } | { label: string; href: string };
}

// Phones and tablets: the price and the button, pinned to the bottom (above
// the site's tab bar) once the purchase card's button has scrolled away, so
// enrolling is always one tap. Wide screens keep the card itself in view.
// Used by course and bundle pages.
export default function BuyBar({ price, originalPrice, visible, action }: BuyBarProps) {
  // Tells the site's WhatsApp button to move up out of the bar's way.
  useEffect(() => {
    if (!visible) return;
    document.documentElement.dataset.buyBar = '';
    return () => {
      delete document.documentElement.dataset.buyBar;
    };
  }, [visible]);

  return (
    <div className={cx(styles.bar, visible && styles.visible)} aria-hidden={!visible} inert={!visible}>
      <div className={styles.price}>
        {price != null && <span className={styles.amount}>{formatPrice(price)}</span>}
        {price != null && originalPrice != null && originalPrice > price && <span className={styles.original}>{formatPrice(originalPrice)}</span>}
      </div>
      {'href' in action ? (
        <Link href={action.href} className={styles.button}>
          {action.label}
        </Link>
      ) : (
        <button type="button" className={styles.button} onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
