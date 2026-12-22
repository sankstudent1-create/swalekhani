/** Dashboard SVG icon set — stroke icons, currentColor, no emoji. */
import React from 'react';

type P = { size?: number; className?: string };

function base(size: number, className: string | undefined, children: React.ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconSparkles = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" />
    </>
  ));

export const IconRocket = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M5 15c-1.5 1.2-2 5-2 5s3.8-.5 5-2" />
      <path d="M14 4c3-2 7-2 7-2s0 4-2 7l-8 8H7v-4l7-9z" />
      <circle cx="15" cy="9" r="2" />
    </>
  ));

/** Paper plane — Create Campaign mark (owner pick 2026-12-22). */
export const IconPaperPlane = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3 11.5 21 3l-6.2 18-3.6-7.2L3 11.5Z" />
      <path d="M11.2 13.8 21 3" />
    </>
  ));

export const IconDatabase = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ));

export const IconMail = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </>
  ));

export const IconChart = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3.5 3.5V20.5h17" />
      <path d="M8 20.5v-6" />
      <path d="M12.5 20.5V8" />
      <path d="M17 20.5v-9.5" />
    </>
  ));

export const IconCake = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M4 21h16" />
      <path d="M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6" />
      <path d="M5 16c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 5 0" />
      <path d="M12 9V6" />
      <path d="M12 3.5a1.3 1.3 0 1 0 .01 0" />
    </>
  ));

export const IconPrinter = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M6 9V3h12v6" />
      <rect x="3" y="9" width="18" height="8" rx="2" />
      <path d="M6 14h12v7H6z" />
    </>
  ));

export const IconDownload = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 3v12" />
      <path d="M6 11l6 6 6-6" />
      <path d="M4 21h16" />
    </>
  ));

export const IconUpload = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 15V3" />
      <path d="M6 7l6-6 6 6" />
      <path d="M4 21h16" />
    </>
  ));

export const IconPlus = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ));

export const IconClock = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ));

export const IconX = ({ size = 16, className }: P) =>
  base(size, className, (
    <>
      <path d="M6 6l12 12M18 6L6 18" />
    </>
  ));

export const IconUsers = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" />
      <path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M18.5 15.4c1.6.7 2.7 2.2 3.1 4.6" />
    </>
  ));

export const IconHome = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </>
  ));

export const IconPen = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 2.8c3.2 3.4 5 7.2 5 11.2L12 21l-5-6.9c0-4 1.8-7.9 5-11.3z" />
      <circle cx="12" cy="10" r="1.9" />
      <path d="M12 11.9V21" />
    </>
  ));

/** AI magic pen — Letter Studio mark (owner pick 2026-12-22):
    diagonal pen + sparkle star + underline stroke. */
export const IconMagicPen = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M15 3.5l5 5-8.5 8.5L6 18.5 7.5 13z" />
      <path d="M13.2 5.3l5 5" />
      <path d="M5 2l.9 2.6 2.6.9-2.6.9L5 9l-.9-2.6L1.5 5.5l2.6-.9L5 2z" />
      <path d="M3 21.8c4.5-1.3 9-1.3 13.5 0" />
    </>
  ));

export const IconEye = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ));

export const IconTrash = ({ size = 16, className }: P) =>
  base(size, className, (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />
    </>
  ));

export const IconArrowLeft = ({ size = 16, className }: P) =>
  base(size, className, (
    <>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </>
  ));

export const IconArrowRight = ({ size = 16, className }: P) =>
  base(size, className, (
    <>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </>
  ));

export const IconCheck = ({ size = 16, className }: P) =>
  base(size, className, (
    <>
      <path d="M4 12.5l5 5L20 6.5" />
    </>
  ));

export const IconLandmark = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3 21h18M4 18h16M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 3L3 9h18l-9-6z" />
    </>
  ));

export const IconGradCap = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 4L2 9l10 5 10-5-10-5z" />
      <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
      <path d="M22 9v5" />
    </>
  ));

export const IconKey = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M11 12 20 3" />
      <path d="M16 7l3 3" />
    </>
  ));

export const IconSend = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4Z" />
    </>
  ));

export const IconUser = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </>
  ));

export const IconCrown = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3.5 8 8 11.5 12 5l4 6.5L20.5 8 19 17.5H5z" />
      <path d="M5.5 20.5h13" />
    </>
  ));

/** Super Admin mark — shield with star. Used for every Super Admin
 *  entry point (dashboard sidebar today) so it never reads as "plan". */
export const IconShieldStar = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 2.8 19 5.6v5.9c0 4.6-3 7.9-7 9.7-4-1.8-7-5.1-7-9.7V5.6z" />
      <path d="m12 7.6 1.35 2.75 3.05.45-2.2 2.15.5 3L12 14.5l-2.7 1.45.5-3-2.2-2.15 3.05-.45z" />
    </>
  ));

/** Stacked layers — saved templates / template library. */
export const IconLayers = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="m12 3 9 4.8-9 4.8-9-4.8z" />
      <path d="m3.5 12.6 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16.9 8.5 4.5 8.5-4.5" />
    </>
  ));

/** Circle-help — Help / how-to, distinct from AI sparkles. */
export const IconHelp = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.4 9.3A2.8 2.8 0 0 1 12 7.5c1.6 0 2.8 1.1 2.8 2.5 0 1.9-2.8 2.2-2.8 4" />
      <circle cx="12" cy="17.4" r="0.7" fill="currentColor" />
    </>
  ));

export const IconLifeBuoy = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="M5.6 5.6 9.2 9.2M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" />
    </>
  ));

export const IconChat = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z" />
    </>
  ));

export const IconSearch = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.8-3.8" />
    </>
  ));

/* ── Batch B additions (2026-12-16) ───────────────────────────── */
export const IconSmartphone = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M10.5 18.8h3" />
    </>
  ));

export const IconMonitor = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <rect x="3" y="4" width="18" height="12.5" rx="2" />
      <path d="M9 20.5h6M12 16.5v4" />
    </>
  ));

export const IconTablet = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
      <path d="M10.5 18.8h3" />
    </>
  ));

export const IconMapPin = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 21.5S5 15.8 5 9.8a7 7 0 0 1 14 0c0 6-7 11.7-7 11.7z" />
      <circle cx="12" cy="9.8" r="2.8" />
    </>
  ));

export const IconGlobe = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.7 3.9 5.8 3.9 9S14.6 18.3 12 21c-2.6-2.7-3.9-5.8-3.9-9S9.4 5.7 12 3z" />
    </>
  ));

export const IconChevronDown = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M5 9.5l7 7 7-7" />
    </>
  ));

export const IconRefresh = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <path d="M20.5 3.5v4h-4" />
    </>
  ));

export const IconLink = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 1 0-6.4-6.4l-1.6 1.7" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 1 0 6.4 6.4l1.6-1.7" />
    </>
  ));

export const IconTable = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 15h18M9.5 4v16M15.5 4v16" />
    </>
  ));

export const IconAlert = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M12 3.5 21.5 20h-19z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.2" r="0.7" fill="currentColor" />
    </>
  ));

export const IconPencil = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4z" />
      <path d="M14.5 6.5l3 3" />
    </>
  ));

export const IconMenu = ({ size = 20, className }: P) =>
  base(size, className, (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </>
  ));

export const IconLogOut = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="M4 12h11M11 7l5 5-5 5" />
    </>
  ));

/** Megaphone — Public Notice mark. */
export const IconMegaphone = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M3 10v4h3l11 5V5L6 10H3Z" />
      <path d="M6 14l1.6 6h3.4L9.6 14.6" />
      <path d="M20 9.5c1.2 1.4 1.2 3.6 0 5" />
    </>
  ));

/** Newspaper — Press Release mark. */
export const IconNewspaper = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M4 5h13v14H6a2 2 0 0 1-2-2V5Z" />
      <path d="M17 9h3v8a2 2 0 0 1-2 2" />
      <path d="M7 9h7M7 13h7M7 16.5h4" />
    </>
  ));
