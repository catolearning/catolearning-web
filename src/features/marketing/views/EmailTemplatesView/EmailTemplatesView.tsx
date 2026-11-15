'use client';

import { useRef, useState } from 'react';
import {
  useMessageTemplates,
  useResetTemplate,
  useSaveTemplate,
  useSendTestTemplate,
  useTemplatePreview,
} from '@/features/marketing/queries/messaging';
import type { MessageTemplate, TemplateFields, TemplateKind } from '@/features/marketing/types';
import cx from '@/shared/lib/cx';
import { formatDateTime } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import styles from './EmailTemplatesView.module.css';

type Field = keyof TemplateFields;
const same = (a: TemplateFields, b: TemplateFields) => (Object.keys(a) as Field[]).every((k) => a[k] === b[k]);

// The email as students see it: an inbox line (subject and preview text), then the email itself,
// in a sandboxed frame (no scripts), at phone or desktop width.
function Preview({ kind, fields }: { kind: TemplateKind; fields: TemplateFields }) {
  const query = useTemplatePreview(kind, fields);
  const [phone, setPhone] = useState(false);
  return (
    <section className={styles.preview} aria-label="Preview">
      <div className={styles.previewBar}>
        <span className={styles.previewTitle}>Preview with sample details</span>
        <div className={styles.widths} role="group" aria-label="Preview width">
          <button type="button" className={cx(styles.width, !phone && styles.widthOn)} aria-pressed={!phone} onClick={() => setPhone(false)}>
            Desktop
          </button>
          <button type="button" className={cx(styles.width, phone && styles.widthOn)} aria-pressed={phone} onClick={() => setPhone(true)}>
            Phone
          </button>
        </div>
      </div>
      {query.data?.problem && <p className={styles.problem}>{query.data.problem}</p>}
      <div className={styles.inbox}>
        <span className={styles.inboxFrom}>CatoLearning</span>
        <span className={styles.inboxSubject}>{query.data?.subject ?? '…'}</span>
      </div>
      <div className={styles.frameWrap}>
        {query.data ? (
          <iframe title="Email preview" sandbox="" srcDoc={query.data.html} className={cx(styles.frame, phone && styles.framePhone)} />
        ) : (
          <div className={styles.frameLoading}>Loading preview…</div>
        )}
      </div>
    </section>
  );
}

function Editor({ template, onDirty }: { template: MessageTemplate; onDirty: (dirty: boolean) => void }) {
  const toast = useToast();
  const save = useSaveTemplate();
  const reset = useResetTemplate();
  const sendTest = useSendTestTemplate();
  const [fields, setFields] = useState<TemplateFields>(template.fields);
  const [confirmReset, setConfirmReset] = useState(false);
  // The box a placeholder button types into: the last one the admin was in, at its cursor.
  const lastField = useRef<{ field: Field; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const dirty = !same(fields, template.fields);
  const isDefault = same(fields, template.defaults);

  const set = (field: Field, value: string) => {
    const next = { ...fields, [field]: value };
    setFields(next);
    onDirty(!same(next, template.fields));
  };
  const track = (field: Field) => (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    lastField.current = { field, el: e.currentTarget };
  };
  const insert = (key: string) => {
    const target = lastField.current ?? { field: 'body' as Field, el: document.getElementById('tpl-body') as HTMLTextAreaElement };
    const { field, el } = target;
    const token = `{{${key}}}`;
    const start = el.selectionStart ?? fields[field].length;
    const end = el.selectionEnd ?? start;
    set(field, fields[field].slice(0, start) + token + fields[field].slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const onSave = () =>
    save.mutate(
      { kind: template.kind, fields },
      {
        onSuccess: () => {
          toast.success(`${template.label} saved. The next one sent uses it.`);
          onDirty(false);
        },
        onError: (e) => toast.error(e.message),
      }
    );
  const onTest = () =>
    sendTest.mutate({ kind: template.kind, fields }, { onSuccess: ({ sentTo }) => toast.success(`Test sent to ${sentTo}`), onError: (e) => toast.error(e.message) });
  const onReset = () => {
    setConfirmReset(false);
    reset.mutate(template.kind, {
      onSuccess: (t) => {
        setFields(t.fields);
        onDirty(false);
        toast.success('Back to the default wording');
      },
      onError: (e) => toast.error(e.message),
    });
  };

  const field = (name: Field, label: string, hint: string, rows?: number) => (
    <FormField label={label} htmlFor={`tpl-${name}`} hint={hint}>
      {rows ? (
        <Textarea id={`tpl-${name}`} value={fields[name]} rows={rows} onChange={(e) => set(name, e.target.value)} onFocus={track(name)} onSelect={track(name)} />
      ) : (
        <Input id={`tpl-${name}`} value={fields[name]} onChange={(e) => set(name, e.target.value)} onFocus={track(name)} onSelect={track(name)} />
      )}
    </FormField>
  );

  return (
    <div className={styles.workspace}>
      <div className={styles.editor}>
        <div className={styles.about}>
          <h2 className={styles.aboutTitle}>{template.label}</h2>
          <p className={styles.aboutText}>{template.sentWhen}</p>
          {template.isMarketing && <p className={styles.aboutText}>Only for students who asked for updates. An unsubscribe link is added at the bottom.</p>}
        </div>

        <div className={styles.chips}>
          <span className={styles.chipsLabel}>Insert student details (into the box you were last in):</span>
          {template.variables.map((v) => (
            <button key={v.key} type="button" className={styles.chip} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(v.key)} title={`e.g. ${v.sample}`}>
              <span className={styles.chipKey}>{`{{${v.key}}}`}</span>
              <span className={styles.chipLabel}>{v.label}</span>
            </button>
          ))}
        </div>

        {field('subject', 'Subject', 'What students see in their inbox. Keep it short and clear.')}
        {field('preheader', 'Preview line', 'The grey text inboxes show after the subject. Optional.')}
        {field('heading', 'Heading', 'The big title at the top of the email. Optional.')}
        {field('body', 'Message', 'Leave an empty line between paragraphs.', 10)}
        {field('buttonLabel', 'Button text', 'The button links to the right page by itself.')}

        <div className={styles.actions}>
          <Button onClick={onSave} disabled={!dirty || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="secondary" onClick={onTest} disabled={sendTest.isPending}>
            {sendTest.isPending ? 'Sending…' : 'Send a test to me'}
          </Button>
          {dirty && (
            <Button
              variant="ghost"
              onClick={() => {
                setFields(template.fields);
                onDirty(false);
              }}
            >
              Discard changes
            </Button>
          )}
          {!isDefault && (
            <Button variant="ghost" className={styles.reset} onClick={() => setConfirmReset(true)}>
              Reset to default
            </Button>
          )}
        </div>
        <p className={styles.saved}>{template.updatedAt ? `Your wording, saved ${formatDateTime(template.updatedAt)}.` : 'Using the default wording.'}</p>
      </div>

      <Preview kind={template.kind} fields={fields} />

      {confirmReset && (
        <ConfirmDialog
          title="Reset to the default wording?"
          message="Your wording for this email will be replaced by the original one."
          confirmLabel="Reset"
          onCancel={() => setConfirmReset(false)}
          onConfirm={onReset}
        />
      )}
    </div>
  );
}

// Admin page: the wording of every email the site sends, with a live preview and a test send.
// The layout (logo, button, footer, order details) is shared and stays the same.
export default function EmailTemplatesView() {
  const query = useMessageTemplates();
  const [kind, setKind] = useState<TemplateKind>('receipt');
  const [dirty, setDirty] = useState(false);
  const [switchTo, setSwitchTo] = useState<TemplateKind | null>(null);
  const pick = (next: TemplateKind) => (next === kind ? undefined : dirty ? setSwitchTo(next) : setKind(next));

  return (
    <QueryState queries={[query]}>
      {(templates) => {
        const template = templates.find((t) => t.kind === kind)!;
        return (
          <div className={styles.page}>
            <p className={styles.intro}>
              Change the words of each email the site sends. The design, your logo, the button&apos;s link and details like the order summary are added for you.
              WhatsApp messages use templates approved by Meta, so their wording is changed in WhatsApp Manager instead.
            </p>
            <div className={styles.kinds} role="tablist" aria-label="Emails">
              {templates.map((t) => (
                <button key={t.kind} type="button" role="tab" aria-selected={t.kind === kind} className={cx(styles.kind, t.kind === kind && styles.kindOn)} onClick={() => pick(t.kind)}>
                  <span className={styles.kindName}>{t.label}</span>
                  <Badge tone={t.updatedAt ? 'info' : 'neutral'}>{t.updatedAt ? 'Edited' : 'Default'}</Badge>
                </button>
              ))}
            </div>
            <Editor key={`${template.kind}:${template.updatedAt}`} template={template} onDirty={setDirty} />
            {switchTo && (
              <ConfirmDialog
                title="Leave without saving?"
                message="Your changes to this email haven't been saved."
                confirmLabel="Leave"
                onCancel={() => setSwitchTo(null)}
                onConfirm={() => {
                  setKind(switchTo);
                  setDirty(false);
                  setSwitchTo(null);
                }}
              />
            )}
          </div>
        );
      }}
    </QueryState>
  );
}
