'use client';

/**
 * Swalekhani Creative Director logo (2026-12-13, his pick:
 * pen logo 2 — hand writing with fountain pen, ink turning
 * digital over an envelope). Cropped tight + ring/shadow so
 * it stands out at small sidebar size.
 */
export function CdLogoMark({ size = 40 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/dashboard-logo.png"
      alt="Swalekhani Creative Director logo"
      width={size}
      height={size}
      style={{
        flexShrink: 0,
        display: 'block',
        objectFit: 'cover',
        borderRadius: Math.max(8, size * 0.28),
        border: '2px solid #fdba74',
        boxShadow: '0 6px 16px rgba(194,65,12,.38)',
        background: '#faf3e1',
      }}
    />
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
