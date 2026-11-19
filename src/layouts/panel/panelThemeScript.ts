// Kept apart from panelTheme.ts (a client module) so the panel layouts, which are server components,
// can put the script in the page as a plain string.

export const KEY = 'panel:theme';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Run before the page paints (the panel layouts' inline script), so a dark panel never flashes light. */
export const PANEL_THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark')t=matchMedia('${DARK_QUERY}').matches?'dark':'light';document.documentElement.dataset.panelTheme=t}catch(e){}`;
