'use client';

/** Friendly pen mascot for empty states (inline SVG, no emoji). */
export function PenMascot({ size = 84 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="cd-mascot-float"
      style={{ display: 'block', margin: '0 auto' }}
    >
      <circle cx="60" cy="60" r="52" fill="#fff3e8" />
      <circle cx="60" cy="60" r="52" stroke="#fdba74" strokeWidth="2" strokeDasharray="4 6" />
      {/* pen body */}
      <path d="M78 22 L94 38 L58 74 L42 58 Z" fill="#431407" />
      <path d="M72 30 L86 44" stroke="#9a3412" strokeWidth="5" strokeLinecap="round" />
      {/* nib */}
      <path d="M42 58 L58 74 L34 92 Q30 94 32 88 Z" fill="#f59e0b" stroke="#431407" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M44 66 L36 86" stroke="#ea580c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="47" cy="69" r="3.4" fill="#431407" />
      {/* face on nib */}
      <circle cx="52" cy="62" r="1.8" fill="#431407" />
      <path d="M55 68 q3 2 6 0" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
      {/* ink swoosh + envelopes */}
      <path d="M30 100 Q58 88 88 96" stroke="#431407" strokeWidth="3" strokeLinecap="round" />
      <g stroke="#431407" strokeWidth="2" strokeLinejoin="round">
        <rect x="76" y="66" width="22" height="15" rx="3" fill="#fbbf24" transform="rotate(-8 87 73)" />
        <path d="M77 68 L87 76 L97 67" fill="none" transform="rotate(-8 87 73)" />
        <rect x="84" y="86" width="18" height="12" rx="3" fill="#fb923c" transform="rotate(6 93 92)" />
      </g>
      <circle cx="70" cy="84" r="2.4" fill="#f59e0b" />
      <circle cx="62" cy="90" r="1.8" fill="#f59e0b" />
    </svg>
  );
}
