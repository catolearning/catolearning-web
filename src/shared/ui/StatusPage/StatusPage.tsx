import type { ReactNode } from 'react';
import styles from './StatusPage.module.css';

interface StatusPageProps {
  code: string;
  title: string;
  message: string;
  children?: ReactNode;
}

// Full-page message for the 404 and error screens; `children` are the actions.
export default function StatusPage({ code, title, message, children }: StatusPageProps) {
  return (
    <main className={styles.page}>
      <p className={styles.code}>{code}</p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.message}>{message}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </main>
  );
}
