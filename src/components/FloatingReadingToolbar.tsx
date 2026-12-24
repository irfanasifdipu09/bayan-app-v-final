import React, { useState } from 'react';
import { Languages, X } from 'lucide-react';
import type { ReadingLanguageSet } from '../types/schema';

interface FloatingReadingToolbarProps {
  languages: ReadingLanguageSet;
  onChangeLanguages: (next: ReadingLanguageSet) => void;
  showTransliteration: boolean;
  onToggleTransliteration: () => void;
  audioVisible?: boolean;
}

/**
 * Frosted-glass collapsible floating pill toolbar at bottom-right for Reading mode.
 * Independently toggles any combination of Arabic, English, and Bengali plus transliteration.
 */
export const FloatingReadingToolbar: React.FC<FloatingReadingToolbarProps> = ({
  languages,
  onChangeLanguages,
  showTransliteration,
  onToggleTransliteration,
  audioVisible = false,
}) => {
  const [expanded, setExpanded] = useState(true);

  const toggle = (key: keyof ReadingLanguageSet) => {
    const next = { ...languages, [key]: !languages[key] };
    // Keep at least 1 language visible so the page never goes blank
    if (!next.ar && !next.en && !next.bn) return;
    onChangeLanguages(next);
  };

  const activeCount = [languages.ar, languages.en, languages.bn].filter(Boolean).length;

  const items: Array<{ key: keyof ReadingLanguageSet; label: string; isAr?: boolean; isBn?: boolean }> = [
    { key: 'ar', label: 'عربي', isAr: true },
    { key: 'en', label: 'EN' },
    { key: 'bn', label: 'বাংলা', isBn: true },
  ];

  return (
    <div
      className={`fixed right-[calc(env(safe-area-inset-right,0px)+0.75rem)] sm:right-[calc(env(safe-area-inset-right,0px)+1.25rem)] z-30 transition-all duration-200 ${
        audioVisible
          ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+9rem)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+6rem)]'
          : 'bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]'
      }`}
    >
      {expanded ? (
        <div
          className="inline-flex items-center gap-1 p-1.5 rounded-full border shadow-lg backdrop-blur-md animate-fade-in"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 86%, transparent)',
            borderColor: 'var(--border-strong)',
          }}
          role="group"
          aria-label="Reading languages and transliteration"
        >
          {items.map((item) => {
            const active = languages[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggle(item.key)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  item.isAr ? 'font-arabic-amiri text-sm leading-none' : item.isBn ? 'font-bengali-ui' : ''
                }`}
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
          <span
            className="mx-0.5 h-4 w-px shrink-0"
            style={{ backgroundColor: 'var(--border-hairline)' }}
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onToggleTransliteration}
            aria-pressed={showTransliteration}
            title="Toggle transliteration under Arabic"
            className="px-2.5 py-1.5 rounded-full text-[11px] font-medium italic transition-colors cursor-pointer whitespace-nowrap border"
            style={{
              backgroundColor: showTransliteration ? 'var(--accent-soft)' : 'transparent',
              borderColor: showTransliteration ? 'var(--accent)' : 'transparent',
              color: showTransliteration ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            Translit
          </button>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="ml-0.5 p-1.5 rounded-full transition-colors cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Collapse language toolbar"
            title="Minimize"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border shadow-lg backdrop-blur-md text-xs font-medium cursor-pointer hover:opacity-90 transition-opacity"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 88%, transparent)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          aria-label="Expand language toolbar"
          title="Languages & Transliteration"
        >
          <Languages className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <span className="tabular-nums">{activeCount}/3</span>
        </button>
      )}
    </div>
  );
};
