import { useId } from 'react';

interface HudaLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Pure typographic wordmark logo for Huda ("Guidance / Right path").
 * No separate icon box — the guiding identity lives inside the full wordmark itself.
 */
export function HudaLogo({ compact = false, className = '' }: HudaLogoProps) {
  const accentId = useId();
  const fontSize = compact ? 23 : 27;

  return (
    <span
      className={`inline-flex flex-col items-start justify-center leading-none select-none ${className}`}
      aria-label="Huda"
    >
      <span
        className="font-bold tracking-[-0.045em] text-[#063A3D] leading-[0.95]"
        style={{
          fontFamily: "'Bricolage Grotesque', system-ui, sans-serif",
          fontSize: `${fontSize}px`,
        }}
      >
        Huda
        <span className="text-[#0F8B8D]">.</span>
      </span>
      <svg
        width={compact ? 58 : 68}
        height={6}
        viewBox="0 0 68 6"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="mt-[2px] block"
      >
        <defs>
          <linearGradient id={accentId} x1="0" y1="3" x2="68" y2="3" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F8B8D" />
            <stop offset="62%" stopColor="#0B5B5D" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>
        </defs>
        <path
          d="M1 4.2C18 1.4 40 1.4 61.5 3.1"
          stroke={`url(#${accentId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M59.5 1.2L66 3.3L59.4 5"
          stroke="#EAB308"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
