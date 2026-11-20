// Stacking order for overlays, lowest first: pass one to Modal or Drawer as `zIndex`,
// so a dialog opened from another always lands on top of it.
export const LAYER = {
  /** Side drawers (RecordDrawer and friends). */
  drawer: 50,
  /** A dialog over the page or a drawer: confirms, forms. Modal's default. */
  dialog: 60,
  /** A picker or editor opened from a dialog (image cropper, item pickers). */
  picker: 65,
  /** Opened from a picker or a drawer's editor (equation and table editors, file settings). */
  nested: 70,
  /** Full-screen viewers over everything on the page (a person's card). */
  viewer: 80,
  /** The admin page jumper (Ctrl/⌘+K). */
  palette: 90,
  /** Sign-in, which can be summoned from anywhere, even over another dialog. */
  signIn: 9998,
} as const;
