import type { ReactNode } from 'react';
import Link from 'next/link';
import PageHero from '@/features/legal/components/PageHero';
import SocialLinks from '@/features/legal/components/SocialLinks';
import { COMPANY, isFilledIn, whatsappLink } from '@/features/legal/lib/company';
import { IconWhatsApp } from '@/shared/ui/brandIcons';
import { IconArrowRight, IconMail, IconMapPin, IconPhone } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './ContactView.module.css';

interface Channel {
  key: string;
  icon: ReactNode;
  tone: string;
  title: string;
  value: string;
  note: string;
  href: string;
  action: string;
  external?: boolean;
}

// Where to look first for the questions people write in with most, so they may not need to wait.
const SHORTCUTS = [
  { href: '/my-enrollments', label: 'Find a course you bought', note: 'Everything you’ve paid for is under My learning (sign in first).' },
  { href: '/refund-policy', label: 'A payment went wrong', note: 'Charged twice, or charged with no access? Here’s what we do.' },
  { href: '/mock-tests', label: 'Try a mock test', note: 'Free tests are open to anyone signed in.' },
];

// Contact, laid out like About: the blue band, then a card per way to reach us rising over its
// edge (WhatsApp only once the number is set), shortcuts for common questions, the social
// profiles and the business details the law asks for (operator, grievance officer).
export default function ContactView() {
  const channels: Channel[] = [
    ...(isFilledIn(COMPANY.whatsapp)
      ? [
          {
            key: 'whatsapp',
            icon: <IconWhatsApp className={styles.channelIcon} />,
            tone: styles.toneGreen,
            title: 'WhatsApp',
            value: COMPANY.phone,
            note: 'Usually the quickest way to reach us.',
            href: whatsappLink('Hi catolearning, I have a question.'),
            action: 'Chat with us',
            external: true,
          },
        ]
      : []),
    {
      key: 'email',
      icon: <IconMail className={styles.channelIcon} />,
      tone: styles.toneBlue,
      title: 'Email',
      value: COMPANY.supportEmail,
      note: 'Best for payment problems: include the email you signed in with.',
      href: `mailto:${COMPANY.supportEmail}`,
      action: 'Write an email',
    },
    {
      key: 'phone',
      icon: <IconPhone className={styles.channelIcon} />,
      tone: styles.toneAmber,
      title: 'Phone',
      value: COMPANY.phone,
      note: 'If we miss your call, we’ll call you back.',
      href: `tel:${COMPANY.phone.replace(/\s/g, '')}`,
      action: 'Call us',
    },
  ];

  return (
    <div className={styles.page}>
      <PageHero
        eyebrow="Contact"
        title="We’re here to help"
        intro="Questions about a course, a payment or your account? Get in touch and a real person will reply, usually within one working day."
        overlap
      />

      <div className={styles.inner}>
        <ul className={cx(styles.channels, channels.length === 2 && styles.channelsTwo)}>
          {channels.map((c) => (
            <li key={c.key} className={styles.channel}>
              <span className={cx(styles.channelTile, c.tone)} aria-hidden="true">
                {c.icon}
              </span>
              <h2 className={styles.channelTitle}>{c.title}</h2>
              <p className={styles.channelValue}>{c.value}</p>
              <p className={styles.channelNote}>{c.note}</p>
              <a
                href={c.href}
                className={styles.channelAction}
                {...(c.external && { target: '_blank', rel: 'noopener noreferrer' })}
              >
                {c.action}
                <IconArrowRight className={styles.actionIcon} />
              </a>
            </li>
          ))}
        </ul>

        <section className={styles.section} aria-labelledby="shortcuts">
          <p className={styles.kicker}>Before you write</p>
          <h2 id="shortcuts" className={styles.sectionTitle}>
            The answer may already be here
          </h2>
          <ul className={styles.shortcuts}>
            {SHORTCUTS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className={styles.shortcut}>
                  <span>
                    <span className={styles.shortcutLabel}>{s.label}</span>
                    <span className={styles.shortcutNote}>{s.note}</span>
                  </span>
                  <IconArrowRight className={styles.shortcutArrow} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.lower}>
          <section className={styles.follow} aria-labelledby="follow">
            <h2 id="follow" className={styles.cardTitle}>
              Follow us
            </h2>
            <p className={styles.cardText}>Free lessons, exam updates and study tips.</p>
            <SocialLinks className={styles.social} />
          </section>

          <section className={styles.details} aria-labelledby="details">
            <h2 id="details" className={styles.cardTitle}>
              Business details
            </h2>
            <dl className={styles.facts}>
              <div>
                <dt>Operated by</dt>
                <dd>{COMPANY.legalName}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd className={styles.address}>
                  <IconMapPin className={styles.pin} />
                  {COMPANY.address}
                </dd>
              </div>
              <div>
                <dt>Grievance officer</dt>
                <dd>
                  {`${COMPANY.grievanceOfficer}, reachable at `}
                  <a href={`mailto:${COMPANY.grievanceEmail}`}>{COMPANY.grievanceEmail}</a>. Complaints are acknowledged within 24 hours and resolved within 15 days.
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
