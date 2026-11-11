import Link from 'next/link';
import { COMPANY, FOOTER_SECTIONS, SocialLinks, isFilledIn } from '@/features/legal';
import Logo from '@/shared/ui/Logo';
import { CookieSettingsButton } from '@/shared/ui/Analytics';
import styles from './Footer.module.css';

const Footer = () => {
  const showEmail = isFilledIn(COMPANY.email);
  const showPhone = isFilledIn(COMPANY.phone);

  return (
    <footer className={styles.footer}>
      <div className={styles.columns}>
        <div className={styles.brand}>
          <Logo variant="light" />
          <p className={styles.about}>
            CatoLearning helps aspirants prepare for India&apos;s toughest economics competitive exams — IES, UPSC, UGC NET/SET, and HSST — with structured courses built around the exact syllabus.
          </p>
          {(showEmail || showPhone) && (
            <p className={styles.contact}>
              {showEmail && <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>}
              {showEmail && showPhone && <span aria-hidden="true"> · </span>}
              {showPhone && <a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a>}
            </p>
          )}
          <SocialLinks className={styles.social} />
        </div>

        {FOOTER_SECTIONS.map((section) => (
          <nav key={section.title} className={styles.section} aria-label={section.title}>
            <h2 className={styles.heading}>{section.title}</h2>
            <ul className={styles.links}>
              {section.links.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className={styles.copyright}>
        Copyright {new Date().getFullYear()} © CatoLearning. All rights reserved. <CookieSettingsButton className={styles.cookies} />
      </p>
    </footer>
  );
};

export default Footer;
