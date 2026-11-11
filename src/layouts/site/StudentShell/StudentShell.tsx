import type { ReactNode } from 'react';
import Navbar from '../Navbar';
import Footer from '../Footer';
import MobileBottomBar from '../MobileBottomBar';
import WhatsAppButton from '../WhatsAppButton';
import styles from './StudentShell.module.css';

// Student-site chrome: navbar, page content, footer, the mobile tab bar and the WhatsApp chat button.
export default function StudentShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <Navbar />
      <main className={styles.main}>{children}</main>
      <Footer />
      <MobileBottomBar />
      <WhatsAppButton />
    </div>
  );
}
