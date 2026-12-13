'use client';

/**
 * Swalekhani Creative Director logo v2 (2026-12-13, his ask:
 * "logo is not that much impressing"). Premium original mark:
 * deep espresso squircle with gold ring, an open envelope with the
 * letter rising out (letters/campaigns), a gold AI spark (AI
 * writing) and an orbit of recipient dots (people/databases).
 * Dark badge pops on the orange login panel and white sidebar.
 */
export function CdLogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="Swalekhani Creative Director logo"
      style={{ flexShrink: 0, display: 'block', filter: 'drop-shadow(0 6px 14px rgba(67,20,7,.35))' }}
    >
      <defs>
        <linearGradient id="cd2Bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#44403c" />
          <stop offset="45%" stopColor="#292524" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>
        <linearGradient id="cd2Gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="cd2Env" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
        <linearGradient id="cd2Paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffedd5" />
        </linearGradient>
        <radialGradient id="cd2Glow" cx="0.3" cy="0.18" r="0.9">
          <stop offset="0%" stopColor="rgba(253,224,171,.5)" />
          <stop offset="55%" stopColor="rgba(253,224,171,0)" />
        </radialGradient>
      </defs>

      {/* badge */}
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#cd2Bg)" />
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#cd2Glow)" />
      <rect x="3.5" y="3.5" width="57" height="57" rx="16.5" fill="none" stroke="url(#cd2Gold)" strokeWidth="1.6" opacity="0.9" />

      {/* orbit ring + recipient dots */}
      <ellipse cx="32" cy="35" rx="24" ry="10.5" fill="none" stroke="rgba(253,224,171,.45)" strokeWidth="1.3" strokeDasharray="3 4" transform="rotate(-14 32 35)" />
      <circle cx="54.5" cy="27" r="2.6" fill="url(#cd2Gold)" />
      <circle cx="10" cy="44" r="2" fill="#fdba74" />

      {/* letter rising out of the envelope */}
      <rect x="20" y="13" width="24" height="24" rx="3.5" fill="url(#cd2Paper)" />
      <path d="M25 20.5 h14" stroke="#ea580c" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M25 26 h10" stroke="#fdba74" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M25 31.5 h12" stroke="#fed7aa" strokeWidth="2.6" strokeLinecap="round" />

      {/* open envelope */}
      <path d="M13 33 L32 45 L51 33 L51 49 a4 4 0 0 1 -4 4 L17 53 a4 4 0 0 1 -4 -4 Z" fill="url(#cd2Env)" />
      <path d="M13 33 L32 45 L51 33" fill="none" stroke="#ffedd5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.95" />
      <path d="M13 51 L26 41.5 M51 51 L38 41.5" stroke="rgba(67,20,7,.28)" strokeWidth="2" strokeLinecap="round" />

      {/* gold AI spark */}
      <path
        d="M49 7 L51.2 13.8 L58 16 L51.2 18.2 L49 25 L46.8 18.2 L40 16 L46.8 13.8 Z"
        fill="url(#cd2Gold)"
        stroke="#fef3c7"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <circle cx="15" cy="15" r="1.8" fill="#fde68a" />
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
          fontFamily: 'var(--font-jakarta), var(--font-outfit), sans-serif',
          fontWeight: 800,
          fontSize: size * 0.54,
          letterSpacing: '-0.02em',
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
              letterSpacing: '0.18em',
              opacity: 0.78,
              marginTop: 3,
            }}
          >
            {subtitle}
          </small>
        )}
      </span>
    </span>
  );
}
