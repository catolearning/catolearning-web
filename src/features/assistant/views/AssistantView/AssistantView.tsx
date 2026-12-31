'use client';

import Link from 'next/link';
import { useState } from 'react';
import { STATUS } from '@/features/assistant/lib/status';
import { useAssistant, useDisconnect } from '@/features/assistant/queries/assistant';
import type { AssistantChangeSummary, AssistantConnection } from '@/features/assistant/types';
import { FilteredList } from '@/shared/data-table/FilterBar';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import EmptyState from '@/shared/ui/EmptyState';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './AssistantView.module.css';

const EXAMPLES = [
  'How many students enrolled this month, and in which courses?',
  'Make a 20% coupon for the UGC NET course until January 31.',
  'Here is a question paper (PDF). Make a mock test from it.',
];

// The AI assistant (/admin/assistant): what Claude or ChatGPT proposed and what became of it, the apps
// connected as this admin, and how to connect one.
export default function AssistantView() {
  const query = useAssistant();
  const disconnect = useDisconnect();
  const toast = useToast();
  const [leaving, setLeaving] = useState<AssistantConnection | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Address copied');
    } catch {
      toast.error('Couldn’t copy. Select the address and copy it yourself');
    }
  };

  return (
    <div className={styles.page}>
      <QueryState queries={[query]}>
        {({ changes, connections, connectorUrl }) => (
          <>
            <section className={styles.section}>
              <h2 className={styles.title}>Proposed changes</h2>
              <p className={styles.intro}>Claude and ChatGPT can only propose. A change happens when you open it here and press Approve, and unanswered ones expire after a day.</p>
              {changes.length ? (
                <FilteredList
                  rows={changes}
                  searchKeys={['summary']}
                  filters={[
                    {
                      id: 'status',
                      label: 'Any status',
                      options: Object.entries(STATUS).map(([value, { label }]) => ({ value, label })),
                      test: (c: AssistantChangeSummary, v: string) => c.status === v,
                    },
                  ]}
                  placeholder="Search changes…"
                >
                  {(shown) => (
                    <ul className={styles.list}>
                      {shown.map((change) => (
                        <li key={change._id}>
                          <Link href={`/admin/assistant/changes/${change._id}`} className={styles.change}>
                            <span className={styles.summary}>{change.summary}</span>
                            <span className={styles.meta}>{`${formatDateTime(change.createdAt)} · ${change.stepCount} step${change.stepCount === 1 ? '' : 's'}`}</span>
                            <Badge tone={STATUS[change.status].tone}>{STATUS[change.status].label}</Badge>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </FilteredList>
              ) : (
                <EmptyState>Nothing proposed yet. Once an assistant is connected, ask it for something.</EmptyState>
              )}
            </section>

            <section className={styles.section}>
              <h2 className={styles.title}>Connected to your account</h2>
              {connections.length ? (
                <ul className={styles.list}>
                  {connections.map((c) => (
                    <li key={c._id} className={styles.connection}>
                      <span className={styles.summary}>{c.client}</span>
                      <span className={styles.meta}>
                        {`Connected ${formatDateTime(c.createdAt)} · ${c.lastUsedAt ? `last used ${formatDateTime(c.lastUsedAt)}` : 'not used yet'}`}
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => setLeaving(c)} disabled={disconnect.isPending}>
                        Disconnect
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>Nothing is connected.</EmptyState>
              )}
            </section>

            <section className={styles.section}>
              <h2 className={styles.title}>Connect Claude or ChatGPT</h2>
              <p className={styles.intro}>Both use this address:</p>
              <span className={styles.address}>
                <code>{connectorUrl}</code>
                <Button size="sm" variant="secondary" onClick={() => copy(connectorUrl)}>
                  Copy address
                </Button>
              </span>
              <h3 className={styles.app}>Claude</h3>
              <ol className={styles.steps}>
                <li>Open Settings, then Connectors, and add a custom connector.</li>
                <li>Name it catolearning, paste the address and press Connect.</li>
                <li>This site opens. Press Allow.</li>
              </ol>
              <h3 className={styles.app}>ChatGPT</h3>
              <ol className={styles.steps}>
                <li>On chatgpt.com in a browser, open Plugins, press + and choose Add custom MCP server. OpenAI offers this on Business, Enterprise and Edu plans.</li>
                <li>Name it catolearning, paste the address as the server URL and choose OAuth.</li>
                <li>Create it as a plugin and install it. When this site opens, press Allow.</li>
                <li>In a new chat, type @ and pick catolearning.</li>
              </ol>
              <p className={styles.intro}>Then ask in your own words, for example:</p>
              <ul className={styles.examples}>
                {EXAMPLES.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </section>
          </>
        )}
      </QueryState>

      {leaving && (
        <ConfirmDialog
          title={`Disconnect ${leaving.client}?`}
          message="It stops working at once. Changes you haven’t approved stay here, and you can connect again any time."
          confirmLabel="Disconnect"
          onCancel={() => setLeaving(null)}
          onConfirm={() => {
            disconnect.mutate(leaving._id, { onSuccess: () => toast.success('Disconnected'), onError: (error) => toast.error(error.message) });
            setLeaving(null);
          }}
        />
      )}
    </div>
  );
}
