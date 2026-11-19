'use client';

import { useEffect, useSyncExternalStore } from 'react';

// The admin and educator panels' light or dark look. The admin's choice is remembered in this browser
// ('panel:theme'); with none, the panel follows the device's setting. While a panel is open the theme
// sits on <html> as data-panel-theme (tokens.css has the dark palette), so dialogs and drawers rendered
// outside the panel follow it too; leaving the panel takes it off, so the student site never changes.

export type PanelTheme = 'light' | 'dark';
import { DARK_QUERY, KEY } from './panelThemeScript';

const listeners = new Set<() => void>();
const stored = (): PanelTheme | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
};
const current = (): PanelTheme => stored() ?? (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light');
const subscribe = (l: () => void) => {
  listeners.add(l);
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', l);
  return () => {
    listeners.delete(l);
    media.removeEventListener('change', l);
  };
};

export function usePanelTheme() {
  // The server render is light; the inline script has already set the real one on <html>.
  const theme = useSyncExternalStore(subscribe, current, () => 'light' as const);
  const setTheme = (next: PanelTheme) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {}
    listeners.forEach((l) => l());
  };
  return { theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}

/** Puts the theme on <html> while the panel is open, and takes it off on the way out. */
export function useApplyPanelTheme(theme: PanelTheme) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.panelTheme = theme;
    return () => {
      delete root.dataset.panelTheme;
    };
  }, [theme]);
}
