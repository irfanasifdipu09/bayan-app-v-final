import React from 'react';

export const OrnamentDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
    <span className="h-px flex-1 max-w-28" style={{ backgroundColor: 'var(--border-hairline)' }} />
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 opacity-75"
      style={{ color: 'var(--accent)' }}
    >
      <rect x="6" y="6" width="12" height="12" stroke="currentColor" strokeWidth="1.2" />
      <rect
        x="6"
        y="6"
        width="12"
        height="12"
        stroke="currentColor"
        strokeWidth="1.2"
        transform="rotate(45 12 12)"
      />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
    <span className="h-px flex-1 max-w-28" style={{ backgroundColor: 'var(--border-hairline)' }} />
  </div>
);
