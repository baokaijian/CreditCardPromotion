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

const CARD_BRAND_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
  银联: {
    label: '银联 UnionPay',
    cls: 'bg-[#007D8A]/10 text-[#00616B] dark:bg-[#00A8B5]/20 dark:text-[#6EE2EC] border-[#007D8A]/20',
    dot: 'bg-[#D92B2B]',
  },
  Visa: {
    label: 'Visa',
    cls: 'bg-[#1A1F71]/10 text-[#1A1F71] dark:bg-[#4F6BFF]/20 dark:text-[#A5B8FF] border-[#1A1F71]/20',
    dot: 'bg-[#1A1F71] dark:bg-[#6D85FF]',
  },
  Mastercard: {
    label: 'Mastercard 万事达',
    cls: 'bg-[#EB001B]/10 text-[#B83200] dark:bg-[#FF7A33]/20 dark:text-[#FFB085] border-[#EB001B]/20',
    dot: 'bg-[#F79E1B]',
  },
  AMEX: {
    label: '美国运通 AMEX',
    cls: 'bg-[#016FD0]/10 text-[#0055A4] dark:bg-[#2E9BFF]/20 dark:text-[#8DC8FF] border-[#016FD0]/20',
    dot: 'bg-[#016FD0]',
  },
  JCB: {
    label: 'JCB',
    cls: 'bg-[#0E8A4E]/10 text-[#0B6B3C] dark:bg-[#23B86E]/20 dark:text-[#7CE8B2] border-[#0E8A4E]/20',
    dot: 'bg-[#0E8A4E]',
  },
  大来: {
    label: '大来 Diners',
    cls: 'bg-[#5856D6]/10 text-[#4644B5] dark:bg-[#7A78F0]/20 dark:text-[#BDBBFF] border-[#5856D6]/20',
    dot: 'bg-[#5856D6]',
  },
};

export const CardBrandBadge: React.FC<{ brand: string; compact?: boolean }> = ({
  brand,
  compact = false,
}) => {
  const meta = CARD_BRAND_STYLE[brand] ?? {
    label: brand,
    cls: 'bg-panel text-muted dark:bg-white/10 dark:text-[#A1A1A6] border-black/[0.08] dark:border-white/10',
    dot: 'bg-faint',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        meta.cls
      )}
    >
      <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', meta.dot)} aria-hidden="true" />
      <span>{compact ? brand : meta.label}</span>
    </span>
  );
};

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
