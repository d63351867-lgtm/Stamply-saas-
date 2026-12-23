interface StamplyLogoProps {
  size?: number;
  accentColor?: string;
}

export function StamplyLogo({ size = 30, accentColor = '#059669' }: StamplyLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="32" height="32" rx="10" fill={accentColor} />
      <rect
        x="5.5"
        y="5.5"
        width="25"
        height="25"
        rx="7.5"
        stroke="rgba(255,255,255,0.34)"
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
      />
      <path
        d="M18 9.75L20.32 14.45L25.5 15.2L21.75 18.85L22.63 24.02L18 21.58L13.37 24.02L14.25 18.85L10.5 15.2L15.68 14.45L18 9.75Z"
        fill="#FFFFFF"
      />
      <path
        d="M15.4 17.6L17.15 19.35L20.85 15.65"
        stroke={accentColor}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
