import React from 'react';
import clsx from 'clsx';
import { useMyCards } from '../hooks/useMyCards';
import { buildAppLaunchInfo, launchBankApp } from '../lib/appLauncher';
import { matchActivityToCards } from '../lib/myCards';
import { formatAreaLabel } from '../lib/scope';
import { ACTIVITY_TYPE_LABELS, ActivityIndexItem, Bank } from '../types/activity';
import { BankBadge, CardBrandBadge, ConfidenceBadge, NewBadge, StatusBadge } from './Badges';
import { SmartphoneIcon } from './Icons';

interface ActivityCardProps {
  activity: ActivityIndexItem;
  bank?: Bank;
  compared: boolean;
  onToggleCompare: (id: string) => void;
  onOpenDetail: (id: string, issuerCode: string) => void;
}

export const ActivityCard: React.FC<ActivityCardProps> = ({
  activity,
  bank,
  compared,
  onToggleCompare,
  onOpenDetail,
}) => {
  const primaryType = ACTIVITY_TYPE_LABELS[activity.activity_types[0]] ?? activity.activity_types[0];
  const period = activity.is_long_term
    ? `${activity.start_date.slice(5)} ~ 长期`
    : `${activity.start_date.slice(5)} ~ ${activity.end_date.slice(5)}`;
  const launchInfo = buildAppLaunchInfo(activity, bank);
  const myCards = useMyCards((s) => s.cards);
  const matchedMine = myCards.length > 0 && matchActivityToCards(activity, myCards).matched;

  const handleQuickLaunch = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (launchInfo.primaryScheme) {
      void launchBankApp(launchInfo.primaryScheme, launchInfo.registerKeyword, (res) => {
        if (res.status === 'fallback' && launchInfo.webUrl) {
          onOpenDetail(activity.id, activity.issuer_code);
        }
      });
    } else {
      onOpenDetail(activity.id, activity.issuer_code);
    }
  };

  return (
    <article
      onClick={() => onOpenDetail(activity.id, activity.issuer_code)}
      className={clsx(
        'rounded-[18px] bg-bg dark:bg-[#1C1C1E] border p-4 transition duration-200 ease-apple cursor-pointer shadow-apple dark:shadow-apple-dark',
        compared
          ? 'border-accent ring-1 ring-accent/30'
          : 'border-black/[0.06] dark:border-white/10 hover:border-black/15 dark:hover:border-white/20'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <BankBadge name={activity.issuer_name} tier={activity.issuer_tier} bank={bank} showTier />
            {activity.is_new && <NewBadge />}
            {matchedMine && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-ok/12 text-[#167934] dark:text-[#5EE07F]">
                适配我的卡
              </span>
            )}
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted dark:text-[#A1A1A6]">
              {primaryType}
            </span>
          </div>
          <h3 className="mt-2 text-[14px] font-semibold text-ink dark:text-[#F5F5F7] leading-snug">
            {activity.title}
          </h3>
          <p className="mt-1 text-xs text-muted dark:text-[#A1A1A6] line-clamp-2">{activity.summary}</p>
          {(activity.card_brands.length > 0 || activity.card_products.length > 0) && (
            <div className="mt-2 flex items-center gap-1.5 flex-wrap">
              {activity.card_brands.map((brand) => (
                <CardBrandBadge key={brand} brand={brand} compact />
              ))}
              {activity.card_products[0] && (
                <span className="text-[11px] text-faint truncate max-w-[180px]">
                  {activity.card_products[0]}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="text-right shrink-0">
          <div className="text-[10px] text-faint">权益分(估)</div>
          <div className="num text-lg font-semibold text-ink dark:text-[#F5F5F7]">
            {activity.benefit.benefit_score ?? '—'}
          </div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-black/[0.05] dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={activity.status} compact />
          <ConfidenceBadge level={activity.confidence.level} />
          <span className="text-faint">{formatAreaLabel(activity)}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="num text-[11px] text-faint">{period}</span>
          <button
            type="button"
            onClick={handleQuickLaunch}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-accent/10 text-accent text-[11px] font-semibold active:opacity-80"
          >
            <SmartphoneIcon className="w-3 h-3" />
            <span>唤起 App</span>
          </button>
          <label
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[11px] text-muted cursor-pointer"
          >
            <input
              type="checkbox"
              checked={compared}
              onChange={() => onToggleCompare(activity.id)}
              className="rounded border-black/20 accent-accent"
            />
            对比
          </label>
        </div>
      </div>
    </article>
  );
};
