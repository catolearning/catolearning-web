'use client';

import Link from 'next/link';
import FieldChange from '@/features/assistant/components/FieldChange';
import QuestionList from '@/features/assistant/components/QuestionList';
import { STATUS } from '@/features/assistant/lib/status';
import { useApproveChange, useAssistantChange, useRejectChange } from '@/features/assistant/queries/assistant';
import type { AssistantChange, AssistantStep } from '@/features/assistant/types';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import styles from './ChangeView.module.css';

/** What the page says about where the change stands. */
function standing(change: AssistantChange) {
  const done = change.steps.filter((s) => s.result?.ok).length;
  switch (change.status) {
    case 'draft':
      return 'The assistant is still adding to this. You can approve it once it’s complete.';
    case 'pending':
      return `Nothing has happened yet. Check it below, then approve or reject it. It expires ${formatDateTime(change.expiresAt)}.`;
    case 'running':
      return 'Running now.';
    case 'done':
      return `Approved ${formatDateTime(change.decidedAt!)}, and everything was done.`;
    case 'failed':
      return done
        ? `It stopped partway: ${done} of ${change.steps.length} steps were done and stay done. The rest didn’t happen.`
        : 'It stopped at the first step, so nothing was changed.';
    case 'rejected':
      return 'You rejected this. Nothing was changed.';
    case 'expired':
      return 'This waited more than a day, so it can’t be approved any more. Ask the assistant to propose it again.';
  }
}

function Step({ step, number, offset, isDecided }: { step: AssistantStep; number: number; offset: number; isDecided: boolean }) {
  return (
    <li className={styles.step}>
      <div className={styles.stepHead}>
        <h3 className={styles.stepTitle}>
          {`${number}. ${step.title}`}
          {step.label && <span className={styles.target}>{step.label}</span>}
        </h3>
        {isDecided && (
          <Badge tone={step.result ? (step.result.ok ? 'success' : 'danger') : 'neutral'}>{step.result ? (step.result.ok ? 'Done' : 'Failed') : 'Not done'}</Badge>
        )}
      </div>
      {step.result && !step.result.ok && <p className={styles.failure}>{step.result.message}</p>}
      {step.result?.link && (
        <Link href={step.result.link} className={styles.link}>
          Open it
        </Link>
      )}
      {step.warnings.length > 0 && (
        <ul className={styles.warnings}>
          {step.warnings.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
      {step.fields.length > 0 && (
        <dl>
          {step.fields.map((field) => (
            <FieldChange key={field.label} field={field} />
          ))}
        </dl>
      )}
      {step.details.length > 0 && (
        <details className={styles.details}>
          <summary>What is deleted</summary>
          <dl>
            {step.details.map((field) => (
              <FieldChange key={field.label} field={field} />
            ))}
          </dl>
        </details>
      )}
      {step.questions.length > 0 && <QuestionList questions={step.questions} offset={offset} />}
    </li>
  );
}

// One change an AI assistant proposed (/admin/assistant/changes/[id]): exactly what will happen, then Approve
// or Reject. The only place a proposal can be carried out.
export default function ChangeView({ changeId }: { changeId: string }) {
  const query = useAssistantChange(changeId);
  const approve = useApproveChange();
  const reject = useRejectChange();
  const toast = useToast();
  const isBusy = approve.isPending || reject.isPending;

  const onApprove = () =>
    approve.mutate(changeId, {
      onSuccess: (change) => (change.status === 'done' ? toast.success('Done') : toast.error('It stopped before the end. See which step below')),
      onError: (error) => toast.error(error.message),
    });
  const onReject = () => reject.mutate(changeId, { onSuccess: () => toast.success('Rejected. Nothing was changed'), onError: (error) => toast.error(error.message) });

  return (
    <div className={styles.page}>
      <Link href="/admin/assistant" className={styles.link}>
        All changes
      </Link>
      <QueryState queries={[query]}>
        {(change) => {
          const isDecided = ['running', 'done', 'failed'].includes(change.status);
          return (
            <>
              <header className={styles.header}>
                <h2 className={styles.title}>{change.summary}</h2>
                <Badge tone={STATUS[change.status].tone}>{STATUS[change.status].label}</Badge>
                <p className={styles.standing} role="status">
                  {standing(change)}
                </p>
              </header>
              <ol className={styles.steps}>
                {change.steps.map((step, i) => (
                  <Step key={i} step={step} number={i + 1} offset={change.steps.slice(0, i).reduce((n, s) => n + s.questions.length, 0)} isDecided={isDecided} />
                ))}
              </ol>
              {(change.status === 'pending' || change.status === 'draft') && (
                <div className={styles.bar}>
                  {approve.error && <p className={styles.failure}>{approve.error.message}</p>}
                  <Button variant="secondary" onClick={onReject} disabled={isBusy}>
                    Reject
                  </Button>
                  {change.status === 'pending' && (
                    <Button onClick={onApprove} disabled={isBusy}>
                      {approve.isPending ? 'Approving…' : 'Approve'}
                    </Button>
                  )}
                </div>
              )}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
