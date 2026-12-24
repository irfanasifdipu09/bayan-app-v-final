import React, { useState, useRef, useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { SourceRef } from '../types/schema';

interface SourceBadgesProps {
  sources?: SourceRef[];
  className?: string;
  onOpenSource?: (source: SourceRef) => void;
}

export const SourceBadges: React.FC<SourceBadgesProps> = ({
  sources,
  className = '',
  onOpenSource,
}) => {
  const [active, setActive] = useState<SourceRef | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setActive(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [active]);

  if (!sources || sources.length === 0) return null;

  return (
    <div className={`relative inline-flex flex-wrap items-center gap-1.5 ${className}`} ref={popoverRef}>
      {sources.map((src, idx) => {
        const isSelected = active?.short_label === src.short_label && active?.name === src.name;
        const label = src.short_label || src.name;
        return (
          <button
            key={`${label}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onOpenSource) {
                onOpenSource(src);
                return;
              }
              setActive(isSelected ? null : src);
            }}
            className="text-[11px] font-medium px-2.5 py-0.5 rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: isSelected ? 'var(--accent)' : 'var(--border-hairline)',
              color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
            }}
            title={
              onOpenSource
                ? `Open ${src.name} in Original Tafsir`
                : `Inspect source: ${src.name}`
            }
          >
            {label}
          </button>
        );
      })}

      {active && !onOpenSource && (
        <div
          className="absolute bottom-full left-0 mb-2 z-30 w-64 rounded-lg border p-3.5 shadow-lg animate-fade-in text-left"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {active.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActive(null)}
              className="p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Close source info"
            >
              <X className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
            </button>
          </div>
          {active.work && (
            <p className="mt-1.5 text-xs font-editorial italic" style={{ color: 'var(--text-secondary)' }}>
              {active.work}
            </p>
          )}
          {active.volume_or_note && (
            <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {active.volume_or_note}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
