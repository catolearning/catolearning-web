import type { ComponentType } from 'react';
import { COMPANY, SOCIAL, isFilledIn, whatsappLink } from '@/features/legal/lib/company';
import { IconFacebook, IconInstagram, IconLinkedIn, IconTelegram, IconWhatsApp, IconYouTube } from '@/shared/ui/brandIcons';
import type { IconProps } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './SocialLinks.module.css';

type Link = { href: string; label: string; Icon: ComponentType<IconProps> };

// WhatsApp and the social profiles as round icon links (footer, contact page).
// Anything still marked TODO in company.ts is left out.
export default function SocialLinks({ className }: { className?: string }) {
  const candidates: (Link | false)[] = [
    isFilledIn(COMPANY.whatsapp) && { href: whatsappLink('Hi catolearning, I have a question.'), label: 'Chat with us on WhatsApp', Icon: IconWhatsApp },
    isFilledIn(SOCIAL.youtube) && { href: SOCIAL.youtube, label: 'catolearning on YouTube', Icon: IconYouTube },
    isFilledIn(SOCIAL.instagram) && { href: SOCIAL.instagram, label: 'catolearning on Instagram', Icon: IconInstagram },
    isFilledIn(SOCIAL.linkedin) && { href: SOCIAL.linkedin, label: 'catolearning on LinkedIn', Icon: IconLinkedIn },
    isFilledIn(SOCIAL.telegram) && { href: SOCIAL.telegram, label: 'catolearning on Telegram', Icon: IconTelegram },
    isFilledIn(SOCIAL.facebook) && { href: SOCIAL.facebook, label: 'catolearning on Facebook', Icon: IconFacebook },
  ];
  const links = candidates.filter((link): link is Link => Boolean(link));
  if (!links.length) return null;

  return (
    <ul className={cx(styles.list, className)}>
      {links.map(({ href, label, Icon }) => (
        <li key={href}>
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={styles.link}>
            <Icon className={styles.icon} />
          </a>
        </li>
      ))}
    </ul>
  );
}
