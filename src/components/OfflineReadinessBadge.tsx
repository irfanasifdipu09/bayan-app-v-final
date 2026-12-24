import React from 'react';
import { CheckCircle2, CloudDownload, HardDrive } from 'lucide-react';
import type { OfflineReadinessStatus } from '../services/offlineSync';

interface OfflineReadinessBadgeProps {
  status: OfflineReadinessStatus | null;
  compact?: boolean;
  onClick?: () => void;
}

export const OfflineReadinessBadge: React.FC<OfflineReadinessBadgeProps> = ({
  status,
  compact = false,
  onClick,
}) => {
  if (!status) return null;

  const isReady = status.isFullyReady || status.isCoreReady;
  const Icon = isReady ? CheckCircle2 : compact ? CloudDownload : HardDrive;

  const content = (
    <div
      className={`inline-flex items-center gap-2 border transition-colors max-w-full ${
        compact ? 'px-3 py-1.5 rounded-2xl sm:rounded-full text-[11px]' : 'px-3.5 py-2 rounded-2xl sm:rounded-full text-xs'
      }`}
      style={{
        backgroundColor: isReady ? 'var(--accent-soft)' : 'var(--bg-surface)',
        borderColor: isReady ? 'var(--accent)' : 'var(--border-hairline)',
        color: isReady ? 'var(--accent)' : 'var(--text-secondary)',
      }}
    >
      <Icon className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
      <span className="font-medium leading-snug tabular-nums break-words">
        {status.detailSummary}
      </span>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="text-left cursor-pointer hover:opacity-85 transition-opacity max-w-full"
        title="Manage Offline Library"
      >
        {content}
      </button>
    );
  }

  return content;
};
