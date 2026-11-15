'use client';

import { useState } from 'react';
import { useAuth } from '@/features/auth';
import cx from '@/shared/lib/cx';
import { ADMIN_PAGES, accessTo } from '@/shared/permissions';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './YourRole.module.css';

const GROUPS = [...new Set(ADMIN_PAGES.map((p) => p.group))];

// "Your role" at the foot of the admin sidebar: the signed-in admin's role (or Full admin), and a
// list of what it lets them use. It only explains; the server decides what they can do.
export default function YourRole() {
  const { permissions, staffRoleName } = useAuth();
  const [open, setOpen] = useState(false);
  const isFull = permissions === null;
  const name = isFull ? 'Full admin' : (staffRoleName ?? 'Staff');
  const pages = ADMIN_PAGES.map((p) => ({ ...p, access: accessTo(permissions, p.key) })).filter((p) => p.access);

  return (
    <>
      <button type="button" className={styles.badge} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={styles.label}>Your role</span>
        <span className={cx(styles.name, isFull && styles.full)}>{name}</span>
        <span className={styles.more}>What can I use?</span>
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)} className={styles.modal}>
          <ModalHeader title={`Your role: ${name}`} onClose={() => setOpen(false)} />
          <div className={styles.body}>
            {isFull ? (
              <p className={styles.note}>You can use every page of the admin panel, and manage staff and their roles.</p>
            ) : (
              <>
                <p className={styles.note}>
                  View: you can look but not change anything. Full: you can add, edit and delete there. Ask a full admin if you need more.
                </p>
                {GROUPS.map((group) => {
                  const inGroup = pages.filter((p) => p.group === group);
                  if (!inGroup.length) return null;
                  return (
                    <div key={group} className={styles.group}>
                      <p className={styles.groupTitle}>{group}</p>
                      <ul className={styles.list}>
                        {inGroup.map((p) => (
                          <li key={p.key} className={styles.row}>
                            <span>{p.label}</span>
                            <span className={cx(styles.level, p.access === 'manage' ? styles.levelFull : styles.levelView)}>{p.access === 'manage' ? 'Full' : 'View'}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {!pages.length && <p className={styles.note}>Your role doesn&apos;t include any pages yet.</p>}
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
