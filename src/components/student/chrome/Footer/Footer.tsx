import Logo from '@/components/Logo';
import styles from './Footer.module.css';

const COMPANY_LINKS = ['Home', 'About us', 'Contact us', 'Privacy policy'];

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

        <div className={styles.column}>
          <h2 className={styles.heading}>Company</h2>
          <ul className={styles.links}>
            {COMPANY_LINKS.map((label) => (
              <li key={label}>
                <a href="#">{label}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.newsletter}>
          <h2 className={styles.heading}>Subscribe to our newsletter</h2>
          <p className={styles.text}>The latest news, articles, and resources, sent to your inbox weekly.</p>
          <div className={styles.subscribe}>
            <input className={styles.email} type="email" placeholder="Enter your email" />
            <button className={styles.subscribeButton}>Subscribe</button>
          </div>
        </div>
      </div>
      <p className={styles.copyright}>Copyright 2026 © CatoLearning. All Right Reserved.</p>
    </footer>
  );
};

export default Footer;
