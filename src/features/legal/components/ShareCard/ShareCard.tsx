'use client';

import { useEffect, useState } from 'react';
import cx from '@/shared/lib/cx';
import { IconCheck, IconShare } from '@/shared/ui/icons';
import styles from './ShareCard.module.css';

// Shares a link straight to one card on the About page (/about#<anchor>): the phone's share sheet
// where there is one, otherwise the link is copied. Opening it scrolls to the card and lights it up.
export default function ShareCard({ anchor, name, iconOnly = false, className }: { anchor: string; name: string; iconOnly?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const share = async () => {
    const url = `${window.location.origin}/about#${anchor}`;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: `${name} · catolearning`, url });
        return;
      } catch (err) {
        // Closing the share sheet isn't a failure; anything else falls back to copying.
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  return (
    <button type="button" onClick={share} className={cx(styles.share, iconOnly && styles.iconOnly, copied && styles.done, className)} title={copied ? 'Link copied' : `Share a link to ${name}`}>
      {copied ? <IconCheck className={styles.icon} /> : <IconShare className={styles.icon} />}
      {iconOnly ? <span className="sr-only">{copied ? 'Link copied' : 'Share'}</span> : copied ? 'Link copied' : 'Share'}
      <span className="sr-only">{copied ? '' : ` a link to ${name}`}</span>
      <span className="sr-only" aria-live="polite">
        {copied ? `Link to ${name} copied` : ''}
      </span>
    </button>
  );
}
