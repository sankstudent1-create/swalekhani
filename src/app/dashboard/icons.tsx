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
      strokeWidth="2"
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
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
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
      <path d="M3 11l9-8 9 8" />
      <path d="M5 9.5V21h14V9.5" />
    </>
  ));

export const IconPen = ({ size = 18, className }: P) =>
  base(size, className, (
    <>
      <path d="M17 3l4 4L8 20l-5 1 1-5L17 3z" />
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
      <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6L3 8z" />
      <path d="M5 21h14" />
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
