'use client';

import type { MouseEvent } from 'react';
import { COMPANY, isFilledIn, whatsappLink } from '@/features/legal';
import { track } from '@/shared/lib/analytics';
import { IconWhatsApp } from '@/shared/ui/brandIcons';
import styles from './WhatsAppButton.module.css';

// The page's name without the site suffix ("Microeconomics for UGC NET").
const pageName = () => document.title.replace(/\s+[—-]\s+CatoLearning.*$/, '').trim();

// "Chat with us" on every student page: opens WhatsApp (the app on phones,
// WhatsApp Web on computers) with a message naming the page the student was
// on, so the reply can start from the right course. Hidden until the business
// number is filled in (COMPANY.whatsapp). It moves up while a course or
// bundle page's buy bar is showing (html[data-buy-bar], set by BuyBar).
export default function WhatsAppButton() {
  if (!isFilledIn(COMPANY.whatsapp)) return null;

  // The link is finished on click, when the page's title and address are known.
  const openChat = (e: MouseEvent<HTMLAnchorElement>) => {
    const name = pageName();
    const onHome = window.location.pathname === '/';
    const page = `${window.location.origin}${window.location.pathname}`;
    e.currentTarget.href = whatsappLink(onHome || !name ? 'Hi CatoLearning, I have a question.' : `Hi CatoLearning, I have a question about ${name}.\n${page}`);
    track({ name: 'contact', method: 'whatsapp' });
  };

  return (
    <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={styles.button} onClick={openChat} aria-label="Chat with us on WhatsApp" title="Chat with us on WhatsApp">
      <IconWhatsApp className={styles.icon} />
    </a>
  );
}
