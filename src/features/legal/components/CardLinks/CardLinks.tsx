import type { ComponentType } from 'react';
import { siteOf } from '@/features/legal/lib/cardLinks';
import type { CardLinks as Links } from '@/features/legal/types';
import cx from '@/shared/lib/cx';
import { IconFacebook, IconGitHub, IconInstagram, IconLinkedIn, IconTelegram, IconWhatsApp, IconYouTube } from '@/shared/ui/brandIcons';
import { IconLink, type IconProps } from '@/shared/ui/icons';
import styles from './CardLinks.module.css';

const ICONS: Record<string, ComponentType<IconProps>> = {
  LinkedIn: IconLinkedIn,
  GitHub: IconGitHub,
  Instagram: IconInstagram,
  YouTube: IconYouTube,
  Facebook: IconFacebook,
  Telegram: IconTelegram,
  WhatsApp: IconWhatsApp,
};

// A person's links on an About page card: pills named by their site, or (`icons`) small square logo
// buttons, named for screen readers and on hover.
export default function CardLinks({ links, name, variant = 'pills', className }: { links: Links; name: string; variant?: 'pills' | 'icons'; className?: string }) {
  if (!links.length) return null;
  return (
    <ul className={cx(styles.links, className)} aria-label={`${name}’s links`}>
      {links.map((url) => {
        const { label } = siteOf(url);
        const Icon = ICONS[label] ?? IconLink;
        return (
          <li key={url}>
            {variant === 'icons' ? (
              <a href={url} target="_blank" rel="noopener noreferrer" className={styles.iconLink} title={label}>
                <Icon className={styles.icon} />
                <span className="sr-only">
                  {name} on {label} (opens in a new tab)
                </span>
              </a>
            ) : (
              <a href={url} target="_blank" rel="noopener noreferrer" className={styles.link}>
                <Icon className={styles.icon} />
                {label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
