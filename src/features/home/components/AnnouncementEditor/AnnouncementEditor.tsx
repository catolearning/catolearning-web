'use client';

import { useState, type FormEvent } from 'react';
import { useAnnouncementForEditing, useSaveAnnouncement } from '@/features/home/queries/announcement';
import type { Announcement } from '@/features/home/types';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Toggle from '@/shared/ui/Toggle';
import { useToast } from '@/shared/ui/Toast';
import styles from './AnnouncementEditor.module.css';

const MAX_TEXT = 120;

function Form({ saved }: { saved: Announcement }) {
  const [form, setForm] = useState(saved);
  const save = useSaveAnnouncement();
  const toast = useToast();
  const dirty = form.text !== saved.text || form.href !== saved.href || form.active !== saved.active;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await save.mutateAsync({ ...form, text: form.text.trim(), href: form.href.trim() });
      toast.success(form.active && form.text.trim() ? 'Announcement is live on the home page' : 'Announcement saved (hidden)');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the announcement");
    }
  };

  return (
    <form onSubmit={submit} className={styles.form}>
      <FormField label="Text" htmlFor="announcement-text" hint={`${form.text.length}/${MAX_TEXT}. Real news only, e.g. a course launch; no countdowns.`}>
        <Input
          id="announcement-text"
          value={form.text}
          maxLength={MAX_TEXT}
          placeholder="Kerala SET Economics is now open"
          onChange={(e) => setForm({ ...form, text: e.target.value })}
        />
      </FormField>
      <FormField label="Link (optional)" htmlFor="announcement-href" hint="A page on this site, starting with /, e.g. /course/kerala-set-economics">
        <Input id="announcement-href" value={form.href} placeholder="/course/…" onChange={(e) => setForm({ ...form, href: e.target.value })} />
      </FormField>
      <div className={styles.footer}>
        {/* Not a <label>: a click on a button inside one is passed to it again, flipping the switch straight back. */}
        <div className={styles.switch}>
          <Toggle checked={form.active} onChange={(active) => setForm({ ...form, active })} aria-labelledby="announcement-show" />
          <span id="announcement-show">Show on the home page</span>
        </div>
        <Button type="submit" size="sm" disabled={!dirty || save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

// Admin dashboard card for the home hero's announcement line: its text, an optional link on this
// site, and an on/off switch. Saving shows it on the home page at once.
export default function AnnouncementEditor() {
  const { data } = useAnnouncementForEditing();
  return (
    <Card padding="md" className={styles.card}>
      <h2 className={styles.title}>Home page announcement</h2>
      <p className={styles.lead}>A short line above the home page heading, with a “New” badge.</p>
      {data ? <Form key={JSON.stringify(data)} saved={data} /> : <p className={styles.lead}>Loading…</p>}
    </Card>
  );
}
