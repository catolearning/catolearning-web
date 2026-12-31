'use client';

import { useState } from 'react';
import { useAnswerConnectRequest, useConnectRequest } from '@/features/assistant/queries/assistant';
import { useAuth } from '@/features/auth';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './ConnectView.module.css';

// Where Claude or ChatGPT sends an admin to sign it in (/admin/assistant/connect): who is asking, what it will
// see, and Allow or Cancel. Then the browser goes back to the app.
export default function ConnectView({ request }: { request: Record<string, string> }) {
  const query = useConnectRequest(request);
  const answer = useAnswerConnectRequest();
  const { user } = useAuth();
  const toast = useToast();
  // Stays busy after the answer, while the browser leaves for the app.
  const [isLeaving, setIsLeaving] = useState(false);

  const respond = (allowed: boolean) => {
    setIsLeaving(true);
    answer.mutate(
      { request, allowed },
      {
        onSuccess: ({ url }) => window.location.assign(url),
        onError: (error) => {
          setIsLeaving(false);
          toast.error(error.message);
        },
      }
    );
  };

  return (
    <div className={styles.page}>
      <QueryState queries={[query]}>
        {({ client, company, isLocal, returnsTo }) => (
          <>
            <h2 className={styles.title}>{`Connect ${client} to this admin panel?`}</h2>
            <p>{`It will act as ${user?.name || user?.email || 'you'}, and see only what your role can see.`}</p>
            <h3 className={styles.heading}>{`${client} will be able to`}</h3>
            <ul className={styles.list}>
              <li>{`Read what this panel shows: courses, tests with their answers, payments, and students’ names, purchases and results. What it reads goes to ${company}, the company that makes ${client}.`}</li>
              <li>Propose changes. Each one waits until you approve it in this panel.</li>
            </ul>
            <h3 className={styles.heading}>It won’t be able to</h3>
            <ul className={styles.list}>
              <li>Change anything by itself.</li>
              <li>See emails or phone numbers.</li>
              <li>Touch staff and roles, upload files, or delete anything for good from the Bin.</li>
            </ul>
            <p className={styles.host}>
              You’ll go back to <strong>{returnsTo}</strong>.
              {isLocal ? ` That’s an app on this computer: allow it only if you just started connecting ${client} yourself.` : ` Allow it only if you just started connecting ${client} yourself.`}
            </p>
            <div className={styles.actions}>
              <Button variant="secondary" onClick={() => respond(false)} disabled={isLeaving}>
                Cancel
              </Button>
              <Button onClick={() => respond(true)} disabled={isLeaving}>
                {isLeaving ? 'Going back…' : 'Allow'}
              </Button>
            </div>
          </>
        )}
      </QueryState>
    </div>
  );
}
