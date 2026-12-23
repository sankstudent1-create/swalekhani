'use client';

/**
 * Swalekhani mascots (2026-12-23, Sanket's pick):
 * Gajju the baby elephant = Creative Director / trust face.
 * Lekhu v2 the envelope = assistant / daily dashboard guide.
 * Each pose generated independently, transparent WebP in /public/mascots.
 */
export type MascotPose =
  | 'hero'
  | 'waving'
  | 'writing'
  | 'success'
  | 'thinking'
  | 'notice'
  | 'delivering'
  | 'duo';

const SRC: Record<MascotPose, string> = {
  hero: '/mascots/lekhu2-hero.webp',
  waving: '/mascots/lekhu2-01-waving.webp',
  writing: '/mascots/lekhu2-02-writing.webp',
  success: '/mascots/lekhu2-03-success.webp',
  thinking: '/mascots/lekhu2-04-thinking.webp',
  notice: '/mascots/lekhu2-05-notice.webp',
  delivering: '/mascots/lekhu2-06-delivering.webp',
  duo: '/mascots/gajju-lekhu-duo.webp',
};

const GAJJU_SRC: Partial<Record<MascotPose, string>> = {
  waving: '/mascots/gajju-01-waving.webp',
  writing: '/mascots/gajju-02-writing.webp',
  success: '/mascots/gajju-03-success.webp',
  thinking: '/mascots/gajju-04-thinking.webp',
  notice: '/mascots/gajju-05-notice.webp',
  delivering: '/mascots/gajju-06-delivering.webp',
};

export function Mascot({
  pose = 'waving',
  who = 'lekhu',
  height = 120,
  alt,
}: {
  pose?: MascotPose;
  who?: 'lekhu' | 'gajju';
  height?: number;
  alt?: string;
}) {
  const src = who === 'gajju' ? GAJJU_SRC[pose] ?? SRC.duo : SRC[pose];
  const label =
    alt ??
    (pose === 'duo'
      ? 'Gajju the Creative Director elephant with Lekhu the envelope assistant'
      : who === 'gajju'
        ? `Gajju the baby elephant mascot, ${pose}`
        : `Lekhu the envelope mascot, ${pose}`);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={label}
      style={{
        height,
        width: 'auto',
        maxWidth: '100%',
        objectFit: 'contain',
        display: 'block',
        margin: '0 auto',
        filter: 'drop-shadow(0 10px 18px rgba(120,53,15,.18))',
      }}
    />
  );
}

/** Section scene: Gajju + Lekhu acting out a dashboard section
 *  (support desk, help question mark, databases, analytics,
 *  birthdays, plan, credentials, people). */
export function SectionScene({
  scene,
  height = 138,
}: {
  scene:
    | 'support'
    | 'help'
    | 'databases'
    | 'analytics'
    | 'birthdays'
    | 'plan'
    | 'credentials'
    | 'people';
  height?: number;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/mascots/section-${scene}.webp`}
      alt={`Gajju and Lekhu — ${scene}`}
      style={{
        height,
        width: 'auto',
        maxWidth: '100%',
        objectFit: 'contain',
        display: 'block',
        filter: 'drop-shadow(0 10px 18px rgba(120,53,15,.16))',
      }}
    />
  );
}
