'use client';

/**
 * Swalekhani Creative Director logo (2026-12-16, his new pick:
 * fountain-pen nib + ink swoosh + three envelopes inside a circle).
 * Transparent PNG, artwork already circular — shown round with a soft
 * ring/shadow so it stands out at small sidebar size. Previous logo
 * kept at /dashboard-logo-old-pen2.png.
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
        objectFit: 'contain',
        borderRadius: '50%',
        border: '2px solid #fdba74',
        boxShadow: '0 6px 16px rgba(194,65,12,.30)',
        background: '#fffaf2',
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

/** Official logo for empty/loading states — centred, gentle float. */
export function BrandLogo({ size = 84 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/dashboard-logo.png"
      alt="Swalekhani"
      width={size}
      height={size}
      className="cd-logo-float"
      style={{
        display: 'block',
        margin: '0 auto',
        objectFit: 'contain',
        borderRadius: '50%',
        border: '2px solid #fdba74',
        boxShadow: '0 8px 20px rgba(242,106,54,.25)',
        background: '#fffaf2',
      }}
    />
  );
}
