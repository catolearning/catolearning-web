import Image from 'next/image';
import { assets } from '@/assets/assets';
import styles from './CallToAction.module.css';

const CallToAction = () => {
  return (
    <div className={styles.section}>
      <h2 className={styles.title}>Prepare smarter, wherever you are</h2>
      <p className={styles.lead}>
        Structured economics courses for IES, UPSC, UGC NET/SET, and HSST — study on your schedule, at your pace.
      </p>
      <div className={styles.actions}>
        <button className={styles.primary}>Get started</button>
        <button className={styles.secondary}>
          Learn more
          <Image src={assets.arrow_icon} alt="arrow_icon" width={15} height={11} />
        </button>
      </div>
    </div>
  );
};

export default CallToAction;
