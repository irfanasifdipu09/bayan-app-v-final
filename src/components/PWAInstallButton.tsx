import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'
        }`}
        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
      >
        <Download className="w-4 h-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
          }`}
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <Share className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div
              className="w-full max-w-sm rounded-xl border p-6 shadow-xl animate-fade-in"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-editorial text-lg font-medium" style={{ color: 'var(--text-primary)' }}>
                  Add to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <li>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                <li>3. Confirm <strong>Add</strong> for a serene, offline-ready reading app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-lg py-2.5 text-sm font-medium cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
      Installable via browser menu (Add to Home Screen / Install app)
    </span>
  );
};
