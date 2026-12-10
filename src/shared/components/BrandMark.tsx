interface BrandMarkProps {
  readonly size?: number;
}

/**
 * Original geometric survey-station and graticule motif.
 * Deep blue and subtle teal — does not copy university logos or iGeoTrans assets.
 */
export function BrandMark({ size = 36 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="brand-mark"
    >
      <rect width="64" height="64" rx="14" className="brand-mark__bg" />
      <circle
        cx="32"
        cy="32"
        r="20"
        stroke="currentColor"
        strokeWidth="2.4"
        opacity="0.9"
      />
      <ellipse
        cx="32"
        cy="32"
        rx="10"
        ry="20"
        className="brand-mark__accent-stroke"
        strokeWidth="2"
      />
      <line
        x1="12"
        y1="32"
        x2="52"
        y2="32"
        stroke="currentColor"
        strokeWidth="1.8"
        opacity="0.75"
      />
      <line
        x1="32"
        y1="12"
        x2="32"
        y2="52"
        stroke="currentColor"
        strokeWidth="1.8"
        opacity="0.75"
      />
      <polygon
        points="32,22 40.5,36.5 23.5,36.5"
        className="brand-mark__accent-fill"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}
