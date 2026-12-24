import React from 'react';
import clsx from 'clsx';
import {
  ActivityStatus,
  Bank,
  CONFIDENCE_LABELS,
  STATUS_LABELS,
} from '../types/activity';

export const StatusBadge: React.FC<{ status: ActivityStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const styles: Record<ActivityStatus, { bg: string; dot: string }> = {
    active: {
      bg: 'bg-ok/12 text-[#167934] dark:text-[#5EE07F]',
      dot: 'bg-ok',
    },
    ending_soon: {
      bg: 'bg-warn/15 text-[#9E5E00] dark:text-[#FFB340]',
      dot: 'bg-warn',
    },
    upcoming: {
      bg: 'bg-info/12 text-[#0062B8] dark:text-[#64B5FF]',
      dot: 'bg-info',
    },
    ended: {
      bg: 'bg-black/[0.06] text-muted dark:bg-white/10 dark:text-[#A1A1A6]',
      dot: 'bg-faint',
    },
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap',
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        styles[status].bg
      )}
    >
      <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', styles[status].dot)} />
      {STATUS_LABELS[status]}
    </span>
  );
};

export const ConfidenceBadge: React.FC<{ level: 'A' | 'B' | 'C' }> = ({ level }) => {
  const info = CONFIDENCE_LABELS[level];
  const styleMap: Record<'A' | 'B' | 'C', string> = {
    A: 'bg-ok/12 text-[#167934] dark:text-[#5EE07F]',
    B: 'bg-black/[0.06] text-muted dark:bg-white/10 dark:text-[#A1A1A6]',
    C: 'bg-warn/15 text-[#9E5E00] dark:text-[#FFB340]',
  };

  return (
    <span
      title={`${level} 级：${info.desc}`}
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        styleMap[level]
      )}
    >
      <span className="font-semibold">{level}</span>
      <span>{info.label}</span>
    </span>
  );
};

export const NewBadge: React.FC<{ label?: string }> = ({ label = '新上线' }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-accent/12 text-accent px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">
    <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
    {label}
  </span>
);

export const BankBadge: React.FC<{
  name: string;
  tier?: string;
  bank?: Bank;
  showTier?: boolean;
}> = ({ name, tier, bank, showTier = false }) => {
  const swatch = bank?.color ?? '#0071E3';
  const displayName = bank?.short_name ?? name;

  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span
        className="w-2 h-2 rounded-[3px] shrink-0"
        style={{ backgroundColor: swatch }}
        aria-hidden="true"
      />
      <span className="truncate font-medium text-ink dark:text-[#F5F5F7]">{displayName}</span>
      {showTier && tier && (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-panel text-muted dark:bg-white/10 dark:text-[#A1A1A6] shrink-0">
          {tier}
        </span>
      )}
    </span>
  );
};
