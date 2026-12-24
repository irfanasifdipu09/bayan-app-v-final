import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface FloatingRailQuickItem {
  id: string;
  label: string;
  active: boolean;
  /** Icon or short numeral/label rendered inside the slim 1-click dock */
  short: React.ReactNode;
  /** Optional subtle accent indicator dot (e.g., direct Quran revelation in Seerah) */
  hasIndicator?: boolean;
  onSelect: () => void;
}

interface FloatingRightRailProps {
  /** Accessible label for the floating rail region */
  ariaLabel: string;
  /** Header title when expanded (e.g., "On Ayah 114:1" or "Ep 99 Segments") */
  title: string;
  /** Optional short right-aligned count/status (e.g., "1/2" or "4") */
  meta?: string;
  /** Optional 0–100 progress bar shown below header when expanded */
  progressPct?: number;
  /** Direct 1-click vertical items shown right inside the compact floating dock */
  quickItems?: FloatingRailQuickItem[];
  /** Higher z-index when rendered inside the Learn modal popup */
  insideModal?: boolean;
  /** Render the rail only on md+ (default true, keeping mobile uncluttered) */
  desktopOnly?: boolean;
  /** Children render prop receives a `collapse` function to snap closed after selection */
  children: (helpers: { collapse: () => void }) => React.ReactNode;
}

/**
 * Floating right-edge navigation rail that stays always in view while scrolling.
 * In its compact state it displays generously spaced 1-click icon/number buttons
 * so users never have to click twice to jump — plus a top expand button to view full labels.
 * Portal-rendered to document.body so ancestor transforms never displace it.
 */
export const FloatingRightRail: React.FC<FloatingRightRailProps> = ({
  ariaLabel,
  title,
  meta,
  progressPct,
  quickItems = [],
  insideModal = false,
  desktopOnly = true,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Snap back to compact 1-click dock when clicking/tapping outside or pressing Escape
  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (panelRef.current && target && !panelRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <aside
      aria-label={ariaLabel}
      data-no-swipe="true"
      className={`${desktopOnly ? 'hidden md:flex' : 'flex'} fixed right-0 top-1/2 -translate-y-1/2 items-center ${
        insideModal ? 'z-[50]' : 'z-30'
      }`}
    >
      <div ref={panelRef} className="relative flex items-center">
        {!open ? (
          <div
            className="flex flex-col items-center py-3 px-1.5 rounded-l-2xl border border-r-0 shadow-md backdrop-blur-md max-h-[76vh]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 94%, transparent)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Expand button for full titles & hints */}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={false}
              aria-label={`Expand ${title}`}
              title={`Expand ${title}`}
              className="w-9 h-8 mb-2 flex items-center justify-center rounded-xl transition-colors cursor-pointer hover:bg-[var(--bg-surface)] shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              className="w-6 h-px mb-2 shrink-0"
              style={{ backgroundColor: 'var(--border-hairline)' }}
              aria-hidden="true"
            />

            {/* Direct 1-click vertical options (generous spacing & hit targets!) */}
            <div className="flex flex-col items-center gap-2 overflow-y-auto px-0.5 py-0.5">
              {quickItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onSelect}
                  aria-label={item.label}
                  aria-current={item.active ? 'true' : undefined}
                  title={item.label}
                  className="relative w-9 h-10 flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  style={{
                    backgroundColor: item.active ? 'var(--accent-soft)' : 'transparent',
                    borderColor: item.active ? 'var(--accent)' : 'transparent',
                    color: item.active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {item.short}
                  {item.hasIndicator && (
                    <span
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--link-revealed)' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            role="region"
            aria-label={title}
            className="mr-2 sm:mr-3 w-64 lg:w-72 max-h-[76vh] flex flex-col rounded-2xl border shadow-xl backdrop-blur-md overflow-hidden animate-fade-in"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 96%, transparent)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div
              className="px-3.5 pt-3 pb-2.5 border-b shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2">
                  <p
                    className="text-[10.5px] font-semibold uppercase tracking-wider truncate"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {title}
                  </p>
                  {meta && (
                    <span
                      className="text-[10.5px] font-semibold tabular-nums shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      {meta}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Collapse panel"
                  title="Collapse"
                  className="p-1 rounded-lg transition-colors hover:opacity-80 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {typeof progressPct === 'number' && (
                <div
                  className="mt-2 h-1 w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                  aria-hidden="true"
                >
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, progressPct))}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-2.5">
              {children({ collapse: () => setOpen(false) })}
            </div>
          </div>
        )}
      </div>
    </aside>,
    document.body
  );
};
