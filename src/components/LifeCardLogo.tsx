interface Props {
  className?: string;
  title?: string;
}

/**
 * Inline SVG logo. Mirrors `public/favicon.svg` so React components can
 * render a vector mark without an extra HTTP request.
 */
export function LifeCardLogo({ className, title }: Props) {
  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
    >
      <defs>
        <linearGradient id="lifecard-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="96" fill="url(#lifecard-logo-bg)" />
      <g fill="#ffffff" opacity="0.95">
        <rect x="64" y="64" width="96" height="96" rx="14" />
        <rect x="352" y="64" width="96" height="96" rx="14" />
        <rect x="64" y="352" width="96" height="96" rx="14" />
      </g>
      <g fill="#e11d48">
        <rect x="88" y="88" width="48" height="48" rx="6" />
        <rect x="376" y="88" width="48" height="48" rx="6" />
        <rect x="88" y="376" width="48" height="48" rx="6" />
      </g>
      <path
        d="M256 360 C 192 312, 152 272, 152 224 C 152 192, 178 168, 210 168 C 232 168, 248 180, 256 196 C 264 180, 280 168, 302 168 C 334 168, 360 192, 360 224 C 360 272, 320 312, 256 360 Z"
        fill="#ffffff"
      />
      <path
        d="M176 244 L 216 244 L 232 216 L 252 280 L 272 232 L 292 252 L 336 252"
        fill="none"
        stroke="#e11d48"
        strokeWidth={14}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
