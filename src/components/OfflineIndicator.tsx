import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-18 md:bottom-5 left-4 z-40 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium shadow-md"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-secondary)',
      }}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
      <span>Offline mode — using cached library</span>
    </div>
  );
};
