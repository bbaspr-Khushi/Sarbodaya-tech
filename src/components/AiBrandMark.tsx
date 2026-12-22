import { useId } from 'react';

interface AiBrandMarkProps {
  /** 'dark' renders glowing sky-cyan Ai on dark navy backgrounds; 'light' renders deep navy A + sky i on white/print backgrounds */
  surface?: 'dark' | 'light';
  /** Extra Tailwind sizing/layout classes (defaults to a compact inline mark matching header typography) */
  className?: string;
}

/**
 * Clean, flat typographic "Ai" brand mark (no enclosing icon box).
 * Based on bold geometric proportions with a luminous sky-cyan spark dot.
 */
export function AiBrandMark({
  surface = 'dark',
  className = 'h-7 w-auto',
}: AiBrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const skyGradId = `ai-sky-${uid}`;
  const iGradId = `ai-i-${uid}`;
  const dotGlowId = `ai-glow-${uid}`;

  if (surface === 'dark') {
    return (
      <svg
        viewBox="0 0 38 32"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <defs>
          <linearGradient
            id={skyGradId}
            x1="3"
            y1="4"
            x2="34"
            y2="28"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#BAE6FD" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
          <radialGradient
            id={dotGlowId}
            cx="30.2"
            cy="6.6"
            r="7.8"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle radial sky aura around the spark dot */}
        <circle cx="30.2" cy="6.6" r="7.8" fill={`url(#${dotGlowId})`} />

        {/* Flat geometric capital A */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M3.2 27.5L11.2 4.5H15.8L23.8 27.5H18.9L17.3 22.5H9.7L8.1 27.5H3.2ZM10.8 18.4H16.2L13.5 10.6L10.8 18.4Z"
          fill={`url(#${skyGradId})`}
        />

        {/* Flat geometric lowercase i stem */}
        <rect
          x="27.8"
          y="11.8"
          width="4.8"
          height="15.7"
          rx="1.2"
          fill={`url(#${skyGradId})`}
        />

        {/* Luminous sky spark dot */}
        <circle cx="30.2" cy="6.6" r="2.8" fill="#BAE6FD" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 38 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id={iGradId}
          x1="28"
          y1="10"
          x2="33"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <radialGradient
          id={dotGlowId}
          cx="30.2"
          cy="6.6"
          r="6.2"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft sky halo around the spark dot */}
      <circle cx="30.2" cy="6.6" r="6.2" fill={`url(#${dotGlowId})`} />

      {/* Crisp deep-navy capital A (high contrast on white & print) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M3.2 27.5L11.2 4.5H15.8L23.8 27.5H18.9L17.3 22.5H9.7L8.1 27.5H3.2ZM10.8 18.4H16.2L13.5 10.6L10.8 18.4Z"
        fill="#0D1B3E"
      />

      {/* Radiant sky lowercase i stem */}
      <rect
        x="27.8"
        y="11.8"
        width="4.8"
        height="15.7"
        rx="1.2"
        fill={`url(#${iGradId})`}
      />

      {/* Bright sky spark dot */}
      <circle cx="30.2" cy="6.6" r="2.8" fill="#38BDF8" />
    </svg>
  );
}
