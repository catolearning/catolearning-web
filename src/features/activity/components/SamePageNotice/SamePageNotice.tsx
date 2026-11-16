import type { PresenceEntry } from '@/features/activity/types';
import { Avatar } from '../PresenceAvatars/PresenceAvatars';
import styles from './SamePageNotice.module.css';

const names = (people: PresenceEntry[]) =>
  people.length === 1 ? people[0].name : `${people.slice(0, -1).map((p) => p.name).join(', ')} and ${people.at(-1)!.name}`;

/**
 * Other admins on this very page. Anyone typing in a form gets a warning: two people saving the same
 * thing means the later save wins, so one of them should wait.
 */
export default function SamePageNotice({ people, path }: { people: PresenceEntry[]; path: string }) {
  const here = people.filter((p) => !p.isYou && p.path === path);
  if (!here.length) return null;
  const editing = here.filter((p) => p.editing);
  return (
    <p className={editing.length ? styles.warn : styles.info} role="status">
      <span className={styles.faces} aria-hidden="true">
        {here.slice(0, 3).map((p) => (
          <Avatar key={p.userId} person={p} size={22} className={styles.face} />
        ))}
      </span>
      {editing.length
        ? `${names(editing)} ${editing.length === 1 ? 'is' : 'are'} editing this page right now. If you both save the same thing, the later save wins, so agree who goes first.`
        : `${names(here)} ${here.length === 1 ? 'is' : 'are'} also on this page.`}
    </p>
  );
}
