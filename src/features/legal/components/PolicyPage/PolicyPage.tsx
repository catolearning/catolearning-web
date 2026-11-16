import type { ReactNode } from 'react';
import Link from 'next/link';
import { COMPANY } from '@/features/legal/lib/company';
import { IconCheck, IconMail } from '@/shared/ui/icons';
import cx from '@/shared/lib/cx';
import styles from './PolicyPage.module.css';

export interface PolicySection {
  /** The section's anchor (/terms#refunds). */
  id: string;
  title: string;
  content: ReactNode;
}

interface PolicyPageProps {
  title: string;
  intro: string;
  /** The page's main points in plain words, shown first. They must say what the sections say. */
  summary: string[];
  sections: PolicySection[];
  /** This page's path, so the other policies can be listed without it. */
  path: string;
}

const POLICIES = [
  { href: '/terms', label: 'Terms of service' },
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/refund-policy', label: 'Refund policy' },
];

// The policy pages (terms, privacy, refunds), laid out like About: the blue heading band
// (the navbar floats over it, Navbar's onBlue), a short summary, then numbered sections with
// an "On this page" list (a sticky side column on wide screens, a fold-out on phones).
export default function PolicyPage({ title, intro, summary, sections, path }: PolicyPageProps) {
  const toc = (
    <ol className={styles.tocList}>
      {sections.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className={styles.tocLink}>
            <span className={styles.tocNum}>{String(i + 1).padStart(2, '0')}</span>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <article className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.glow} aria-hidden="true" />
        <div className={cx(styles.inner, styles.heroInner)}>
          <p className={styles.eyebrow}>Legal</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.intro}>{intro}</p>
          <p className={styles.updated}>Last updated {COMPANY.updated}</p>
        </div>
      </header>

      <div className={cx(styles.inner, styles.layout)}>
        <aside className={styles.aside} aria-label="On this page">
          <details className={styles.tocMobile}>
            <summary className={styles.tocSummary}>On this page</summary>
            {toc}
          </details>
          <div className={styles.tocDesktop}>
            <p className={styles.tocHeading}>On this page</p>
            {toc}
          </div>
        </aside>

        <div className={styles.main}>
          <section className={styles.summary} aria-labelledby="in-short">
            <h2 id="in-short" className={styles.summaryTitle}>
              In short
            </h2>
            <ul className={styles.summaryList}>
              {summary.map((point) => (
                <li key={point}>
                  <IconCheck className={styles.summaryIcon} aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <p className={styles.summaryNote}>The full wording below is what applies.</p>
          </section>

          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className={styles.section} aria-labelledby={`${s.id}-title`}>
              <h2 id={`${s.id}-title`} className={styles.sectionTitle}>
                <span className={styles.sectionNum} aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {s.title}
              </h2>
              <div className={styles.prose}>{s.content}</div>
            </section>
          ))}

          <div className={styles.contact}>
            <div>
              <h2 className={styles.contactTitle}>Questions about this page?</h2>
              <p className={styles.contactText}>Write to us and a real person will reply, usually within one working day.</p>
            </div>
            <div className={styles.contactActions}>
              <a href={`mailto:${COMPANY.email}`} className={styles.contactButton}>
                <IconMail className={styles.contactIcon} aria-hidden="true" />
                {COMPANY.email}
              </a>
              <Link href="/contact" className={styles.contactLink}>
                Other ways to reach us
              </Link>
            </div>
          </div>

          <nav className={styles.others} aria-label="Other policies">
            <span className={styles.othersLabel}>Also read</span>
            {POLICIES.filter((p) => p.href !== path).map((p) => (
              <Link key={p.href} href={p.href} className={styles.othersLink}>
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </article>
  );
}
