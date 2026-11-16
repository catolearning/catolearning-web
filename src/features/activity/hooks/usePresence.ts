'use client';

import { useEffect, useState } from 'react';
import { usePresenceQuery } from '@/features/activity/queries/activity';
import { leavePresence } from '@/features/activity/services/activity';

/** Typing in a form within this long counts as editing the page. */
const EDITING_MS = 60_000;

const newTabId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

/**
 * Reports this panel tab (its page, and whether its admin is typing) and returns everyone in the
 * panel now. Mounted once, in the panel shell.
 */
export function usePresence(path: string, enabled = true) {
  const [tabId] = useState(newTabId);
  const [editing, setEditing] = useState(false);

  // Any typing or picking in a form on the page: editing, until a minute passes without any.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onInput = () => {
      setEditing(true);
      clearTimeout(timer);
      timer = setTimeout(() => setEditing(false), EDITING_MS);
    };
    document.addEventListener('input', onInput, true);
    document.addEventListener('change', onInput, true);
    return () => {
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('change', onInput, true);
      clearTimeout(timer);
    };
  }, []);

  // A new page starts out as viewing.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setEditing(false);
  }

  // Closing the tab leaves at once (best effort; otherwise the server forgets it after 45s).
  useEffect(() => {
    const onHide = () => {
      if (enabled) void leavePresence(tabId).catch(() => {});
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      onHide();
    };
  }, [tabId, enabled]);

  const query = usePresenceQuery(tabId, path, editing, enabled);
  return { people: query.data ?? [], editing };
}
