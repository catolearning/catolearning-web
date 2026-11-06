import Link from 'next/link';
import { LEGAL_LINKS } from '@/features/legal';
import Logo from '@/shared/ui/Logo';
import styles from './Footer.module.css';

const Footer = () => {
  return (
    <footer className={styles.footer}>
      <div className={styles.columns}>
        <div className={styles.column}>
          <Logo variant="light" />
          <p className={styles.about}>
            CatoLearning helps aspirants prepare for India&apos;s toughest economics competitive exams — IES, UPSC, UGC NET/SET, and HSST — with structured courses built around the exact syllabus.
          </p>
        </div>

        <nav className={styles.column} aria-label="Company">
          <h2 className={styles.heading}>Company</h2>
          <ul className={styles.links}>
            {LEGAL_LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className={styles.copyright}>Copyright {new Date().getFullYear()} © CatoLearning. All rights reserved.</p>
    </footer>
  );
};

export default Footer;
