// Small inline icon set shared by the panels and the student site —
// self-contained (no new asset files needed) since the shared asset library
// has no edit/delete/nav icons that fit a dashboard UI. Renders at 20px by
// default; a className that sets width/height overrides that.

import type { ComponentType, ReactNode } from 'react';

export interface IconProps {
  className?: string;
}

export type IconComponent = ComponentType<IconProps>;

const Svg = ({ className, children }: IconProps & { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width={20}
    height={20}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {children}
  </svg>
);

export const IconDashboard = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.2" />
  </Svg>
);

export const IconCourses = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 5.5c2-1 5-1 7 0v13c-2-1-5-1-7 0v-13Z" />
    <path d="M20 5.5c-2-1-5-1-7 0v13c2-1 5-1 7 0v-13Z" />
  </Svg>
);

export const IconStudents = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
    <circle cx="17" cy="9" r="2.3" />
    <path d="M15.5 12.2c2.4.3 4 2 4 4.3" />
  </Svg>
);

export const IconEducators = (props: IconProps) => (
  <Svg {...props}>
    <path d="M2.5 9 12 4.5 21.5 9 12 13.5 2.5 9Z" />
    <path d="M6 11v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V11" />
  </Svg>
);

export const IconTestimonials = (props: IconProps) => (
  <Svg {...props}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" />
    <path d="M9 10.5h.01M12 10.5h.01M15 10.5h.01" />
  </Svg>
);

export const IconAdmins = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6L12 3Z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);

export const IconLogs = (props: IconProps) => (
  <Svg {...props}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </Svg>
);

export const IconFile = (props: IconProps) => (
  <Svg {...props}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
    <path d="M14 3v5h5" />
    <path d="M9 13.5h1.5a1.5 1.5 0 0 0 0-3H9v6" />
  </Svg>
);

export const IconTests = (props: IconProps) => (
  <Svg {...props}>
    <rect x="4.5" y="3.5" width="15" height="17" rx="1.5" />
    <path d="M8 8.5h1.5M8 12.5h1.5M8 16.5h1.5M12 8.5h4M12 12.5h4M12 16.5h4" />
  </Svg>
);

export const IconEnrollments = (props: IconProps) => (
  <Svg {...props}>
    <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
    <path d="M9 3v2h6V3" />
    <path d="M8.5 11.5 10.5 13.5 15 9" />
  </Svg>
);

export const IconPayments = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="5.5" width="18" height="13" rx="1.8" />
    <path d="M3 9.5h18" />
    <path d="M6.5 14.5h4" />
  </Svg>
);

export const IconTag = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9-9-9Z" />
    <circle cx="7.5" cy="7.5" r="1.3" />
  </Svg>
);

/** A ticket stub: the admin Tickets board. */
export const IconTicket = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1.5A1.5 1.5 0 0 0 4.5 19h15a1.5 1.5 0 0 0 1.5-1.5V16a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6.5A1.5 1.5 0 0 0 19.5 5h-15A1.5 1.5 0 0 0 3 6.5Z" />
    <path d="M14 5v2M14 11v2M14 17v2" />
  </Svg>
);

export const IconBundle = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="7" width="18" height="13" rx="1.8" />
    <path d="M3 11h18" />
    <path d="M12 7v13" />
    <path d="M12 7c-1.5-3-5-3.5-5-1.2C7 7 9.5 7 12 7Z" />
    <path d="M12 7c1.5-3 5-3.5 5-1.2C17 7 14.5 7 12 7Z" />
  </Svg>
);

export const IconCampaign = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1Z" />
    <path d="M16 9a3.5 3.5 0 0 1 0 6" />
    <path d="M18.5 6.5a7 7 0 0 1 0 11" />
  </Svg>
);

export const IconMail = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="5" width="18" height="14" rx="1.8" />
    <path d="m4 7 8 6 8-6" />
  </Svg>
);

export const IconPhone = (props: IconProps) => (
  <Svg {...props}>
    <path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
  </Svg>
);

export const IconMapPin = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Svg>
);

export const IconFollowUp = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 6.5h1.5l2 9h10l2-6.5H7" />
    <circle cx="9" cy="19" r="1.2" />
    <circle cx="16.5" cy="19" r="1.2" />
    <path d="M14 3.5 16 5.5l-2 2" />
    <path d="M16 5.5h-4" />
  </Svg>
);

export const IconLogout = (props: IconProps) => (
  <Svg {...props}>
    <path d="M9 20H5.5A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H9" />
    <path d="M14.5 16 19 12l-4.5-4" />
    <path d="M19 12H9" />
  </Svg>
);

export const IconSearch = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m20 20-4.3-4.3" />
  </Svg>
);

export const IconPlus = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const IconEdit = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 20h4l10.5-10.5a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4Z" />
    <path d="M13.5 6.5 17.5 10.5" />
  </Svg>
);

export const IconTrash = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4.5 7h15" />
    <path d="M9 7V4.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3V7" />
    <path d="M6.5 7 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
    <path d="M10 11v6M14 11v6" />
  </Svg>
);

export const IconClose = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);

export const IconMenu = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Svg>
);

export const IconChevronLeft = (props: IconProps) => (
  <Svg {...props}>
    <path d="m14.5 6-6 6 6 6" />
  </Svg>
);

export const IconChevronRight = (props: IconProps) => (
  <Svg {...props}>
    <path d="m9.5 6 6 6-6 6" />
  </Svg>
);

export const IconArrowRight = (props: IconProps) => (
  <Svg {...props}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

export const IconChevronUp = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 15l6-6 6 6" />
  </Svg>
);

export const IconChevronDown = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 9l6 6 6-6" />
  </Svg>
);

export const IconUpload = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 15V4" />
    <path d="M7.5 8.5 12 4l4.5 4.5" />
    <path d="M4.5 15v3a1.8 1.8 0 0 0 1.8 1.8h11.4A1.8 1.8 0 0 0 19.5 18v-3" />
  </Svg>
);

export const IconGrip = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" className={className}>
    <circle cx="9" cy="6" r="1.4" />
    <circle cx="9" cy="12" r="1.4" />
    <circle cx="9" cy="18" r="1.4" />
    <circle cx="15" cy="6" r="1.4" />
    <circle cx="15" cy="12" r="1.4" />
    <circle cx="15" cy="18" r="1.4" />
  </svg>
);

export const IconSettings = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v2.2M12 18.8V21M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M3 12h2.2M18.8 12H21M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
  </Svg>
);

export const IconChart = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />
  </Svg>
);

export const IconClosedCaptions = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M9.5 10.2a2 2 0 0 0-3.4 1.4v1a2 2 0 0 0 3.4 1.4" />
    <path d="M17.4 10.2a2 2 0 0 0-3.4 1.4v1a2 2 0 0 0 3.4 1.4" />
  </Svg>
);

export const IconClock = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const IconVideo = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="5.5" width="13" height="13" rx="2" />
    <path d="M16 10.2 21 7v10l-5-3.2" />
  </Svg>
);

export const IconPause = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" className={className}>
    <path d="M7 5.5h3.2v13H7zM13.8 5.5H17v13h-3.2z" />
  </svg>
);

export const IconPlay = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" className={className}>
    <path d="M8 5.5v13l11-6.5-11-6.5Z" />
  </svg>
);

export const IconSun = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
  </Svg>
);

export const IconMoon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
  </Svg>
);


export const IconCheck = (props: IconProps) => (
  <Svg {...props}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);

export const IconLock = (props: IconProps) => (
  <Svg {...props}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Svg>
);

export const IconInfo = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.75h.01" />
  </Svg>
);

export const IconLink = (props: IconProps) => (
  <Svg {...props}>
    <path d="M10 13.5a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" />
    <path d="M14 10.5a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
  </Svg>
);

// Share: three connected dots (the Android share mark), not an arrow out of a tray, which reads as upload.
export const IconShare = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="18" cy="5.5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
  </Svg>
);

// ---- Panel menu icons, so each admin page reads distinctly in the collapsed sidebar ----

/** Study materials: a stack of notes. */
export const IconNotes = (props: IconProps) => (
  <Svg {...props}>
    <rect x="6" y="3" width="13" height="16" rx="1.6" />
    <path d="M9 7.5h7M9 11h7M9 14.5h4" />
    <path d="M6 6H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h11" />
  </Svg>
);

/** Test series: tests stacked in layers. */
export const IconLayers = (props: IconProps) => (
  <Svg {...props}>
    <path d="m12 3 9 5-9 5-9-5 9-5Z" />
    <path d="m3 13 9 5 9-5" />
  </Svg>
);

/** Live test series: a calendar with a dot for the day it's held. */
export const IconCalendar = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="1.8" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <circle cx="12" cy="15" r="1.6" fill="currentColor" />
  </Svg>
);

/** Colleges: a building with columns. */
export const IconCollege = (props: IconProps) => (
  <Svg {...props}>
    <path d="m3 9 9-5 9 5" />
    <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" />
    <path d="M3 20.5h18" />
  </Svg>
);

/** Expenses: a receipt. */
export const IconReceipt = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </Svg>
);

/** Email templates: a page with layout blocks. */
export const IconTemplate = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.8" />
    <path d="M3.5 9h17M9 9v11.5" />
  </Svg>
);

/** Server: stacked rack units. */
export const IconServer = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3.5" y="4" width="17" height="7" rx="1.5" />
    <rect x="3.5" y="13" width="17" height="7" rx="1.5" />
    <path d="M7 7.5h.01M7 16.5h.01" />
  </Svg>
);

/** Help: a question mark in a circle. */
export const IconSparkle = (props: IconProps) => (
  <Svg {...props}>
    <path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8L11 4z" />
    <path d="M18.5 15.5v5M16 18h5" />
  </Svg>
);

export const IconHelp = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8" />
    <path d="M12 17h.01" />
  </Svg>
);
