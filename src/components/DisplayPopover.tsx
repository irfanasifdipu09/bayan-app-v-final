import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import type { AppSettings, ThemeMode } from '../types/schema';
import { RECITERS } from '../data/juzData';

interface DisplayPopoverProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const VIEWPORT_MARGIN = 12;

export const DisplayPopover: React.FC<DisplayPopoverProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>({
    top: 64,
    left: VIEWPORT_MARGIN,
    width: 300,
    maxHeight: 520,
  });

  useLayoutEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = triggerRef.current?.getBoundingClientRect();
      const top = rect ? Math.max(VIEWPORT_MARGIN, rect.bottom + 8) : 64;
      const maxHeight = Math.max(220, vh - top - VIEWPORT_MARGIN);

      if (vw < 640) {
        const width = Math.max(240, vw - VIEWPORT_MARGIN * 2);
        setCoords({
          top,
          left: VIEWPORT_MARGIN,
          width,
          maxHeight,
        });
      } else {
        const width = Math.min(320, vw - VIEWPORT_MARGIN * 2);
        const preferredLeft = rect ? rect.right - width : vw - width - VIEWPORT_MARGIN;
        const left = Math.max(
          VIEWPORT_MARGIN,
          Math.min(preferredLeft, vw - width - VIEWPORT_MARGIN)
        );
        setCoords({
          top,
          left,
          width,
          maxHeight,
        });
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current && target && triggerRef.current.contains(target)) return;
      if (panelRef.current && target && panelRef.current.contains(target)) return;
      setOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const showTranslit = settings.show_transliteration !== false;
  const showWordByWord = settings.show_word_by_word !== false;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg border text-xs font-semibold tracking-tight transition-colors cursor-pointer"
        style={{
          backgroundColor: open ? 'var(--accent-soft)' : 'var(--bg-elevated)',
          borderColor: open ? 'var(--accent)' : 'var(--border-hairline)',
          color: open ? 'var(--accent)' : 'var(--text-primary)',
        }}
        aria-expanded={open}
        aria-label="Display & typography settings"
        title="Display settings (Aa)"
      >
        Aa
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Display & typography settings"
            className="fixed rounded-2xl border p-4 shadow-xl z-50 animate-fade-in space-y-4 overflow-y-auto"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Theme */}
            <div>
              <p className="text-[11px] font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                Theme
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'paper', label: 'Paper', bg: '#FAF7F0', fg: '#1C1917', accent: '#1E4D3B' },
                    { id: 'sepia', label: 'Sepia', bg: '#F2E9D8', fg: '#2B2016', accent: '#6E3F1E' },
                    { id: 'night', label: 'Night', bg: '#111315', fg: '#ECE7DC', accent: '#D4AF37' },
                  ] as { id: ThemeMode; label: string; bg: string; fg: string; accent: string }[]
                ).map((t) => {
                  const active = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: t.id })}
                      className="py-2 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: t.bg,
                        color: t.fg,
                        borderColor: active ? t.accent : 'var(--border-hairline)',
                        boxShadow: active ? `0 0 0 1px ${t.accent}` : 'none',
                      }}
                    >
                      {active && <Check className="w-3 h-3" style={{ color: t.accent }} />}
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Sizes */}
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Arabic Size</span>
                  <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>
                    {settings.arabic_size}px
                  </span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={54}
                  value={settings.arabic_size}
                  onChange={(e) => onUpdateSettings({ arabic_size: Number(e.target.value) })}
                  className="study-slider w-full"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Translation Size</span>
                  <span className="tabular-nums font-medium" style={{ color: 'var(--accent)' }}>
                    {settings.translation_size}px
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={26}
                  value={settings.translation_size}
                  onChange={(e) => onUpdateSettings({ translation_size: Number(e.target.value) })}
                  className="study-slider w-full"
                />
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span style={{ color: 'var(--text-secondary)' }}>Show Transliteration</span>
                <input
                  type="checkbox"
                  checked={showTranslit}
                  onChange={(e) => onUpdateSettings({ show_transliteration: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span style={{ color: 'var(--text-secondary)' }}>Show Word-by-Word</span>
                <input
                  type="checkbox"
                  checked={showWordByWord}
                  onChange={(e) => onUpdateSettings({ show_word_by_word: e.target.checked })}
                  className="accent-[var(--accent)] w-4 h-4 cursor-pointer"
                />
              </label>
            </div>

            {/* Quick Reciter Selector */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <label
                htmlFor="display-reciter-select"
                className="block text-[11px] font-semibold mb-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                Audio Reciter
              </label>
              <select
                id="display-reciter-select"
                value={settings.reciter_id || 'Alafasy_128kbps'}
                onChange={(e) =>
                  onUpdateSettings({ reciter_id: e.target.value as AppSettings['reciter_id'] })
                }
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
