'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useImageUpload } from '@/features/media';
import { useEducators, type Educator } from '@/features/people';
import { useAboutPageForEditing, useSaveAboutPage } from '@/features/legal/queries/aboutPage';
import { MAX_LINKS, type AboutPageContent, type AboutPageInput, type CardLinks, type TeamMember } from '@/features/legal/types';
import { usePageAccess } from '@/shared/lib/pageAccess';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import QueryState from '@/shared/ui/QueryState';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import { useToast } from '@/shared/ui/Toast';
import { IconChevronDown, IconChevronUp, IconClose, IconPlus, IconTrash } from '@/shared/ui/icons';
import styles from './AboutPageEditorView.module.css';

const RichTextEditor = dynamic(() => import('@/shared/ui/RichTextEditor'), { ssr: false, loading: () => <div className={styles.editorLoading} /> });

const toDraft = (page: AboutPageContent): AboutPageInput => ({
  heading: page.heading,
  intro: page.intro,
  story: page.story,
  mission: page.mission,
  founderName: page.founderName,
  founderTitle: page.founderTitle,
  founderImage: page.founderImage,
  founderMessage: page.founderMessage,
  founderLinks: page.founderLinks,
  teachers: page.teachers.map((t) => ({ educatorId: t._id, links: t.links, since: t.since })),
  teamHeading: page.teamHeading,
  team: page.team,
});

// Links left empty are dropped on save rather than refused.
const cleanLinks = (links: CardLinks) => links.map((l) => l.trim()).filter(Boolean);
const cleaned = (d: AboutPageInput): AboutPageInput => ({
  ...d,
  founderLinks: cleanLinks(d.founderLinks),
  teachers: d.teachers.map((t) => ({ ...t, links: cleanLinks(t.links) })),
  team: d.team.map((m) => ({ ...m, links: cleanLinks(m.links) })),
});

const newMember = (): TeamMember => ({ id: Math.random().toString(36).slice(2, 10), name: '', role: '', imageUrl: '', bio: '', links: [''], since: '' });

function move<T>(list: T[], from: number, by: number) {
  const to = from + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// Up, down and remove for a row in an ordered list.
function RowTools({ index, count, onMove, onRemove, label }: { index: number; count: number; onMove: (by: number) => void; onRemove: () => void; label: string }) {
  return (
    <div className={styles.rowTools}>
      <button type="button" className={styles.tool} onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`} title="Move up">
        <IconChevronUp />
      </button>
      <button type="button" className={styles.tool} onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${label} down`} title="Move down">
        <IconChevronDown />
      </button>
      <button type="button" className={`${styles.tool} ${styles.remove}`} onClick={onRemove} aria-label={`Remove ${label}`} title="Remove">
        <IconTrash />
      </button>
    </div>
  );
}

// A card's links: one box each, + Add link (up to MAX_LINKS). The page labels them by site.
function LinksField({ links, onChange, idPrefix }: { links: CardLinks; onChange: (links: CardLinks) => void; idPrefix: string }) {
  const rows = links.length ? links : [''];
  return (
    <fieldset className={styles.links}>
      <legend className={styles.linksLegend}>Links (optional)</legend>
      <p className={styles.linksHint}>LinkedIn, GitHub, Instagram, YouTube, a website… each starting with https://</p>
      {rows.map((link, i) => (
        <div key={i} className={styles.linkRow}>
          <Input
            id={`${idPrefix}-link-${i}`}
            aria-label={`Link ${i + 1}`}
            value={link}
            maxLength={300}
            inputMode="url"
            placeholder="https://www.linkedin.com/in/…"
            onChange={(e) => onChange(rows.map((l, j) => (j === i ? e.target.value : l)))}
          />
          <button
            type="button"
            className={`${styles.tool} ${styles.remove}`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
            aria-label={`Remove link ${i + 1}`}
            title="Remove link"
            disabled={rows.length === 1 && !link}
          >
            <IconClose />
          </button>
        </div>
      ))}
      {rows.length < MAX_LINKS && (
        <button type="button" className={styles.addLink} onClick={() => onChange([...rows, ''])}>
          <IconPlus className={styles.plus} /> Add link
        </button>
      )}
    </fieldset>
  );
}

// The year someone joined, shown on their card as "With us since 2024".
function SinceField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <FormField label="With us since (optional)" htmlFor={id} hint="The year, like 2024.">
      <Input
        id={id}
        value={value}
        inputMode="numeric"
        maxLength={4}
        placeholder="2024"
        className={styles.year}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      />
    </FormField>
  );
}

function Editor({ saved, educators }: { saved: AboutPageContent; educators: Educator[] }) {
  const [draft, setDraft] = useState(() => toDraft(saved));
  const save = useSaveAboutPage();
  const toast = useToast();
  const imageUpload = useImageUpload();
  const upload = async (file: File) => (await imageUpload.mutateAsync(file)).url;
  const canEdit = usePageAccess() === 'manage';
  const dirty = JSON.stringify(cleaned(draft)) !== JSON.stringify(toDraft(saved));

  const set = <K extends keyof AboutPageInput>(key: K, value: AboutPageInput[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setMember = (i: number, patch: Partial<TeamMember>) => set('team', draft.team.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  const byId = new Map(educators.map((e) => [e._id, e]));
  const picked = draft.teachers.filter((t) => byId.has(t.educatorId));
  const unpicked = educators.filter((e) => !draft.teachers.some((t) => t.educatorId === e._id));
  const setTeacher = (id: string, patch: { links?: CardLinks; since?: string }) => set('teachers', picked.map((t) => (t.educatorId === id ? { ...t, ...patch } : t)));

  const submit = async () => {
    if (!dirty || save.isPending) return;
    try {
      const next = await save.mutateAsync(cleaned(draft));
      setDraft(toDraft(next));
      toast.success('About page saved. It’s live now.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Couldn’t save the About page');
    }
  };

  // Ctrl/⌘+S saves; leaving with unsaved edits asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void submit();
      }
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', warn);
    };
  });

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <p className={styles.lead}>
          What visitors read at <strong>/about</strong>. Empty sections are left out of the page. Every card there has a Share button that copies a link straight to
          it.
          {!saved.updatedAt && ' It shows the built-in wording below until you first save.'}
        </p>
        <Link href="/about" target="_blank" className={styles.viewLink}>
          View the page ↗
        </Link>
      </div>

      <fieldset disabled={!canEdit} className={styles.fieldset}>
        <Card padding="md">
          <h2 className={styles.cardTitle}>Top of the page</h2>
          <div className={styles.fields}>
            <FormField label="Heading" htmlFor="about-heading">
              <Input id="about-heading" value={draft.heading} maxLength={120} onChange={(e) => set('heading', e.target.value)} placeholder="About catolearning" />
            </FormField>
            <FormField label="Short introduction" htmlFor="about-intro" hint="One or two sentences under the heading.">
              <Textarea id="about-intro" value={draft.intro} maxLength={400} rows={3} onChange={(e) => set('intro', e.target.value)} />
            </FormField>
          </div>
        </Card>

        <Card padding="md">
          <h2 className={styles.cardTitle}>Founder</h2>
          <p className={styles.hint}>Shown right under the heading, with a large photo and a message from them. Leave the name empty to hide it.</p>
          <div className={styles.memberBody}>
            <div className={styles.photo}>
              <ImageField value={draft.founderImage} onChange={(src) => set('founderImage', src)} upload={upload} shape="round" crop={{ aspect: 1, width: 600 }} />
            </div>
            <div className={styles.fields}>
              <div className={styles.pair}>
                <FormField label="Name" htmlFor="about-founder-name">
                  <Input id="about-founder-name" value={draft.founderName} maxLength={80} onChange={(e) => set('founderName', e.target.value)} />
                </FormField>
                <FormField label="Title" htmlFor="about-founder-title">
                  <Input
                    id="about-founder-title"
                    value={draft.founderTitle}
                    maxLength={120}
                    placeholder="Founder & lead faculty"
                    onChange={(e) => set('founderTitle', e.target.value)}
                  />
                </FormField>
              </div>
              <FormField label="Message from the founder" htmlFor="about-founder-message" hint="In their own words, to students. Leave a blank line between paragraphs.">
                <Textarea id="about-founder-message" value={draft.founderMessage} maxLength={3000} rows={7} onChange={(e) => set('founderMessage', e.target.value)} />
              </FormField>
              <LinksField idPrefix="founder" links={draft.founderLinks} onChange={(links) => set('founderLinks', links)} />
            </div>
          </div>
        </Card>

        <Card padding="md">
          <h2 className={styles.cardTitle}>Our story</h2>
          <p className={styles.hint}>Who started catolearning, when and why. Keep it true: no invented numbers or results.</p>
          <RichTextEditor value={draft.story} onChange={(html) => set('story', html)} />
        </Card>

        <Card padding="md">
          <h2 className={styles.cardTitle}>Mission</h2>
          <FormField label="One line on what you want for students" htmlFor="about-mission" hint="Shown large in its own band. Leave empty to hide it.">
            <Input
              id="about-mission"
              value={draft.mission}
              maxLength={300}
              onChange={(e) => set('mission', e.target.value)}
              placeholder="Good exam preparation that every student in Kerala can afford."
            />
          </FormField>
        </Card>

        <Card padding="md">
          <h2 className={styles.cardTitle}>Teachers</h2>
          <p className={styles.hint}>
            Pick educators to show, in order, and add their links here. Their photo and bio come from <Link href="/admin/educators">Educators</Link>; change them there.
          </p>
          <ul className={styles.members}>
            {picked.map((t, i) => {
              const e = byId.get(t.educatorId)!;
              return (
                <li key={t.educatorId} className={styles.member}>
                  <div className={styles.memberHead}>
                    <span className={styles.teacherHead}>
                      <Image src={e.imageUrl} alt="" className={styles.avatar} width={32} height={32} />
                      <span className={styles.memberNo}>{e.name}</span>
                    </span>
                    <RowTools
                      index={i}
                      count={picked.length}
                      label={e.name}
                      onMove={(by) => set('teachers', move(picked, i, by))}
                      onRemove={() => set('teachers', picked.filter((x) => x.educatorId !== t.educatorId))}
                    />
                  </div>
                  <div className={styles.memberBody}>
                    <div className={styles.fields}>
                      <SinceField id={`teacher-since-${t.educatorId}`} value={t.since} onChange={(since) => setTeacher(t.educatorId, { since })} />
                      <LinksField idPrefix={`teacher-${t.educatorId}`} links={t.links} onChange={(links) => setTeacher(t.educatorId, { links })} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {unpicked.length > 0 ? (
            <Select
              aria-label="Add a teacher"
              value=""
              onChange={(e) => e.target.value && set('teachers', [...picked, { educatorId: e.target.value, links: [], since: '' }])}
              className={styles.addSelect}
            >
              <option value="">+ Add a teacher…</option>
              {unpicked.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name}
                </option>
              ))}
            </Select>
          ) : (
            !educators.length && <p className={styles.hint}>No educator profiles yet. Add them in Educators first.</p>
          )}
        </Card>

        <Card padding="md">
          <h2 className={styles.cardTitle}>Platform team</h2>
          <p className={styles.hint}>
            The people who build and run the website and keep it working. Leave the list empty to hide the section. Photos are shown square: they look best taken from
            the chest up, against the same plain background, in daylight.
          </p>
          <FormField label="Section heading" htmlFor="about-team-heading">
            <Input id="about-team-heading" value={draft.teamHeading} maxLength={80} onChange={(e) => set('teamHeading', e.target.value)} placeholder="The team behind the platform" />
          </FormField>
          <ul className={styles.members}>
            {draft.team.map((m, i) => (
              <li key={m.id} className={styles.member}>
                <div className={styles.memberHead}>
                  <span className={styles.memberNo}>{m.name || `Team member ${i + 1}`}</span>
                  <RowTools
                    index={i}
                    count={draft.team.length}
                    label={m.name || `team member ${i + 1}`}
                    onMove={(by) => set('team', move(draft.team, i, by))}
                    onRemove={() => set('team', draft.team.filter((x) => x.id !== m.id))}
                  />
                </div>
                <div className={styles.memberBody}>
                  <div className={styles.photo}>
                    <ImageField value={m.imageUrl} onChange={(imageUrl) => setMember(i, { imageUrl })} upload={upload} crop={{ aspect: 1, width: 800 }} />
                  </div>
                  <div className={styles.fields}>
                    <div className={styles.pair}>
                      <FormField label="Name" htmlFor={`m-name-${m.id}`}>
                        <Input id={`m-name-${m.id}`} value={m.name} maxLength={80} onChange={(e) => setMember(i, { name: e.target.value })} />
                      </FormField>
                      <FormField label="Role" htmlFor={`m-role-${m.id}`}>
                        <Input id={`m-role-${m.id}`} value={m.role} maxLength={80} placeholder="Development, Design, Support…" onChange={(e) => setMember(i, { role: e.target.value })} />
                      </FormField>
                    </div>
                    <FormField label="About (optional)" htmlFor={`m-bio-${m.id}`} hint="The card shows the first few lines; tapping it shows all of it.">
                      <Textarea id={`m-bio-${m.id}`} value={m.bio} maxLength={1500} rows={3} onChange={(e) => setMember(i, { bio: e.target.value })} />
                    </FormField>
                    <SinceField id={`m-since-${m.id}`} value={m.since} onChange={(since) => setMember(i, { since })} />
                    <LinksField idPrefix={`m-${m.id}`} links={m.links} onChange={(links) => setMember(i, { links })} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Button variant="secondary" size="sm" onClick={() => set('team', [...draft.team, newMember()])} disabled={draft.team.length >= 30}>
            <IconPlus className={styles.plus} /> Add team member
          </Button>
        </Card>
      </fieldset>

      {canEdit && (
        <div className={styles.saveBar}>
          <span className={styles.saveState}>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <Button variant="secondary" onClick={() => setDraft(toDraft(saved))} disabled={!dirty || save.isPending}>
            Discard
          </Button>
          <Button onClick={submit} disabled={!dirty || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      )}
    </div>
  );
}

// /admin/about-page: edits the public About page (one row, PUT /api/about-page). Saving shows it at once.
export default function AboutPageEditorView() {
  const pageQuery = useAboutPageForEditing();
  const educatorsQuery = useEducators();
  return (
    <QueryState queries={[pageQuery, educatorsQuery]}>
      {(page, educators) => <Editor key={page.updatedAt ?? 'new'} saved={page} educators={educators} />}
    </QueryState>
  );
}
