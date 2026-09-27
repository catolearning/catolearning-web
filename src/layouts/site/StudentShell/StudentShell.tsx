import type { ReactNode } from 'react';
import Navbar from '../Navbar';
import Footer from '../Footer';
import MobileBottomBar from '../MobileBottomBar';
import styles from './StudentShell.module.css';

// Student-site chrome: navbar, page content, footer and the mobile tab bar.
export default function StudentShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <Navbar />
      <main className={styles.main}>{children}</main>
      <Footer />
      <MobileBottomBar />
    </div>
  );
}
