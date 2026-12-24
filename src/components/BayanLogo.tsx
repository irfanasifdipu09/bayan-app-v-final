import React from 'react';

interface BayanLogoProps {
  className?: string;
}

/**
 * Custom calligraphic Arabic ب (Ba') emblem for Bayan.
 */
export const BayanLogo: React.FC<BayanLogoProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        stroke="var(--accent)"
        strokeWidth="1.25"
        strokeOpacity="0.35"
        fill="var(--accent-soft)"
      />
      {/* Calligraphic Arabic ب (Ba') sweeping reed-pen stroke */}
      <path
        d="M30.5 14.2C30.9 15.6 31.1 17.3 30.8 18.8C30.3 21.1 28.4 22.8 25.1 23.4C22.4 23.9 18.4 24.1 14.8 23.5C11.7 23 9.7 21.5 9.3 19.3C9.1 18.2 9.4 17.1 10.1 16.2C10.5 15.7 11.2 16 11.1 16.7C10.9 17.9 11.1 18.9 11.8 19.6C12.9 20.6 15.1 21 18.8 21C22.6 21 25.7 20.6 27.2 19.6C28.3 18.8 28.8 17.5 28.6 15.8C28.5 15.1 28.4 14.5 28.8 14C29.2 13.5 30.2 13.5 30.5 14.2Z"
        fill="var(--accent)"
      />
      {/* Traditional diamond nuqta dot beneath ب */}
      <path
        d="M20 26.2L22.35 28.55L20 30.9L17.65 28.55L20 26.2Z"
        fill="var(--accent)"
      />
    </svg>
  );
};
