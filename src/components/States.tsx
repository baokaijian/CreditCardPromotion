import React from 'react';
import { InfoIcon, ResetIcon } from './Icons';

export const LoadingSkeleton: React.FC = () => (
  <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8 animate-pulse" aria-busy="true" aria-label="正在加载数据">
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-[108px] rounded-[18px] bg-panel dark:bg-[#1C1C1E] p-5 flex flex-col justify-between"
        >
          <div className="h-3 w-20 rounded bg-black/10 dark:bg-white/10" />
          <div className="h-7 w-16 rounded bg-black/10 dark:bg-white/10" />
        </div>
      ))}
    </div>
    <div className="h-14 rounded-[14px] bg-panel dark:bg-[#1C1C1E]" />
    <div className="rounded-[18px] bg-panel dark:bg-[#1C1C1E] p-5 space-y-3">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="h-11 rounded-[10px] bg-bg/70 dark:bg-white/5" />
      ))}
    </div>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => (
  <div className="max-w-lg mx-auto my-20 px-6">
    <div className="rounded-[18px] bg-panel dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 p-8 text-center">
      <div className="w-10 h-10 mx-auto mb-4 rounded-full bg-danger/12 text-danger flex items-center justify-center">
        <InfoIcon className="w-5 h-5" />
      </div>
      <h2 className="text-base font-semibold text-ink dark:text-[#F5F5F7]">无法加载活动数据</h2>
      <p className="mt-2 text-sm text-muted dark:text-[#A1A1A6] break-words">{message}</p>
      <p className="mt-1 text-xs text-faint">请检查 public/data 静态数据文件是否存在或格式是否正确。</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-1.5 rounded-[10px] bg-accent text-white text-sm font-medium px-4 py-2 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ResetIcon className="w-4 h-4" />
        重新加载
      </button>
    </div>
  </div>
);

export const EmptyState: React.FC<{
  title?: string;
  description?: string;
  onReset?: () => void;
}> = ({
  title = '当前条件下没有活动',
  description = '可以尝试放宽筛选条件、切换地区口径，或勾选“已结束”查看历史记录。',
  onReset,
}) => (
  <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 py-16 px-6 text-center">
    <div className="w-11 h-11 mx-auto mb-4 rounded-full bg-panel dark:bg-white/10 flex items-center justify-center text-faint">
      <InfoIcon className="w-5 h-5" />
    </div>
    <h3 className="text-[15px] font-semibold text-ink dark:text-[#F5F5F7]">{title}</h3>
    <p className="mt-1.5 text-sm text-muted dark:text-[#A1A1A6] max-w-md mx-auto">{description}</p>
    {onReset && (
      <button
        type="button"
        onClick={onReset}
        className="mt-5 inline-flex items-center gap-1.5 rounded-[10px] bg-ink text-white dark:bg-[#F5F5F7] dark:text-black text-xs font-medium px-4 py-2 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <ResetIcon className="w-3.5 h-3.5" />
        放宽筛选
      </button>
    )}
  </div>
);
