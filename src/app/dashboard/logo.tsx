'use client';

/**
 * Swalekhani Creative Director logo (2026-12-13, his ask):
 * original vector mark for our work — a letter/envelope (letters,
 * campaigns) with a four-point AI spark (AI writing) and recipient
 * dots (people/databases), on the brand orange gradient squircle.
 */
export function CdLogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Swalekhani Creative Director logo"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <defs>
        <linearGradient id="cdLogoGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="55%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#9a3412" />
        </linearGradient>
        <linearGradient id="cdLogoPaper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffedd5" />
        </linearGradient>
      </defs>
      {/* squircle badge */}
      <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#cdLogoGrad)" />
      <rect x="2" y="2" width="60" height="60" rx="17" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
      {/* envelope / letter */}
      <rect x="13" y="21" width="34" height="25" rx="4.5" fill="url(#cdLogoPaper)" />
      <path
        d="M14.5 23.5 L30 34.5 L45.5 23.5"
        fill="none"
        stroke="#ea580c"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* letter lines */}
      <path d="M19 40.5 h13" stroke="#fdba74" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 45.5 h8" stroke="#fed7aa" strokeWidth="3" strokeLinecap="round" />
      {/* AI spark */}
      <path
        d="M48.5 9.5 L50.6 15.9 L57 18 L50.6 20.1 L48.5 26.5 L46.4 20.1 L40 18 L46.4 15.9 Z"
        fill="#fff7ed"
        stroke="#ffedd5"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* recipient dots */}
      <circle cx="50" cy="49" r="3.4" fill="#ffffff" />
      <circle cx="41.5" cy="52.5" r="2.4" fill="rgba(255,255,255,.75)" />
    </svg>
  );
}

export function CdLogo({
  size = 40,
  light = false,
  subtitle = 'CREATIVE DIRECTOR',
}: {
  size?: number;
  light?: boolean;
  subtitle?: string;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
      <CdLogoMark size={size} />
      <span
        style={{
          fontFamily: 'var(--font-outfit), sans-serif',
          fontWeight: 750,
          fontSize: size * 0.52,
          letterSpacing: '-0.01em',
          lineHeight: 1.05,
          color: light ? '#fff' : 'inherit',
        }}
      >
        Swalekhani
        {subtitle && (
          <small
            style={{
              display: 'block',
              fontSize: Math.max(8.5, size * 0.22),
              fontWeight: 700,
              letterSpacing: '0.16em',
              opacity: 0.75,
              marginTop: 2,
            }}
          >
            {subtitle}
          </small>
        )}
      </span>
    </span>
  );
}
