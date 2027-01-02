import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ColumnDef,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useFilters } from '../hooks/useFilters';
import { useMyCards } from '../hooks/useMyCards';
import { downloadCSV } from '../lib/export';
import { matchActivityToCards } from '../lib/myCards';
import { formatAreaLabel } from '../lib/scope';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityIndexItem,
  Bank,
  SortKey,
} from '../types/activity';
import { ActivityCard } from './ActivityCard';
import { BankBadge, CardBrandBadge, ConfidenceBadge, NewBadge, StatusBadge } from './Badges';
import { ColumnsIcon, DownloadIcon, InfoIcon } from './Icons';
import { EmptyState } from './States';

interface ActivityTableProps {
  activities: ActivityIndexItem[];
  banks: Bank[];
  excludedNingboCount: number;
}

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'default', label: '默认（状态 → 权益分）' },
  { value: 'score_desc', label: '权益分从高到低' },
  { value: 'score_asc', label: '权益分从低到高' },
  { value: 'end_asc', label: '最快到期优先' },
  { value: 'start_desc', label: '最新开始优先' },
  { value: 'updated_desc', label: '最近更新优先' },
];

const COLUMN_NAMES: Record<string, string> = {
  cards: '适配卡种 / 卡组织',
  area: '适用地区',
  period: '活动周期',
  status: '状态',
  score: '权益分（估算）',
  confidence: '可信度',
  updated_at: '更新时间',
};

export const ActivityTable: React.FC<ActivityTableProps> = ({
  activities,
  banks,
  excludedNingboCount,
}) => {
  const view = useFilters((s) => s.view);
  const sort = useFilters((s) => s.sort);
  const setSort = useFilters((s) => s.setSort);
  const compareIds = useFilters((s) => s.compareIds);
  const toggleCompare = useFilters((s) => s.toggleCompare);
  const openDetail = useFilters((s) => s.openDetail);
  const resetFilters = useFilters((s) => s.resetFilters);
  const myCards = useMyCards((s) => s.cards);

  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!colMenuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColMenuOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [colMenuOpen]);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const columns = useMemo<ColumnDef<ActivityIndexItem>[]>(
    () => [
      {
        id: 'select',
        header: () => <span className="sr-only">勾选对比</span>,
        cell: ({ row }) => {
          const id = row.original.id;
          const checked = compareIds.includes(id);
          return (
            <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-center">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleCompare(id)}
                aria-label={`选择对比 ${row.original.title}`}
                className="w-4 h-4 rounded border-black/20 accent-accent cursor-pointer focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>
          );
        },
        size: 40,
      },
      {
        id: 'title',
        header: '活动名称',
        cell: ({ row }) => {
          const item = row.original;
          const primaryType = ACTIVITY_TYPE_LABELS[item.activity_types[0]] ?? item.activity_types[0];
          const matchedMine = myCards.length > 0 && matchActivityToCards(item, myCards).matched;
          return (
            <div className="min-w-0 max-w-[340px]">
              <div className="flex items-center gap-1.5">
                {item.is_new && <NewBadge />}
                {matchedMine && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-ok/12 text-[#167934] dark:text-[#5EE07F] shrink-0">
                    适配我的卡
                  </span>
                )}
                <span className="font-medium text-ink dark:text-[#F5F5F7] truncate">{item.title}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-panel dark:bg-white/10 text-muted dark:text-[#A1A1A6] shrink-0">
                  {primaryType}
                </span>
              </div>
              <div className="text-xs text-faint truncate mt-0.5">{item.summary}</div>
            </div>
          );
        },
      },
      {
        id: 'bank',
        header: '发卡银行',
        cell: ({ row }) => (
          <BankBadge
            name={row.original.issuer_name}
            tier={row.original.issuer_tier}
            bank={bankMap.get(row.original.issuer_code)}
            showTier
          />
        ),
      },
      {
        id: 'cards',
        header: '适配卡种 / 卡组织',
        cell: ({ row }) => {
          const { card_products, card_brands } = row.original;
          const primaryCard = card_products[0] ?? '不限卡种';
          return (
            <div className="min-w-0 max-w-[200px] space-y-1">
              <div className="text-xs text-ink dark:text-[#F5F5F7] truncate" title={card_products.join('、')}>
                {primaryCard}
                {card_products.length > 1 && (
                  <span className="text-faint ml-1">等{card_products.length}类</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {card_brands.slice(0, 3).map((b) => (
                  <CardBrandBadge key={b} brand={b} compact />
                ))}
                {card_brands.length > 3 && (
                  <span className="text-[10px] text-faint">+{card_brands.length - 3}</span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: 'area',
        header: '地区范围',
        cell: ({ row }) => (
          <span className="text-[13px] text-muted dark:text-[#A1A1A6] whitespace-nowrap">
            {formatAreaLabel(row.original)}
          </span>
        ),
      },
      {
        id: 'period',
        header: '活动周期',
        cell: ({ row }) => {
          const a = row.original;
          const text = a.is_long_term
            ? `${a.start_date.slice(5)} ~ 长期`
            : `${a.start_date.slice(5)} ~ ${a.end_date.slice(5)}`;
          return <span className="num text-[13px] text-muted dark:text-[#A1A1A6] whitespace-nowrap">{text}</span>;
        },
      },
      {
        id: 'status',
        header: '状态',
        cell: ({ row }) => <StatusBadge status={row.original.status} compact />,
      },
      {
        id: 'score',
        header: () => (
          <span title="内部标准化估值（0-100），非数值型权益不打分">权益分（估算）</span>
        ),
        cell: ({ row }) => {
          const score = row.original.benefit.benefit_score;
          if (score == null) {
            return (
              <span className="text-xs text-faint whitespace-nowrap" title="非数值型权益">
                非数值
              </span>
            );
          }
          return (
            <div className="flex items-center gap-2 num">
              <span
                className={clsx(
                  'font-semibold text-sm',
                  score >= 75
                    ? 'text-[#167934] dark:text-[#5EE07F]'
                    : score >= 55
                      ? 'text-ink dark:text-[#F5F5F7]'
                      : 'text-muted'
                )}
              >
                {score}
              </span>
              <div className="w-12 h-1.5 rounded-full bg-panel dark:bg-white/10 overflow-hidden hidden xl:block">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.min(100, score)}%` }}
                />
              </div>
            </div>
          );
        },
      },
      {
        id: 'confidence',
        header: '复核状态',
        cell: ({ row }) => <ConfidenceBadge level={row.original.confidence.level} />,
      },
      {
        id: 'updated_at',
        header: '更新时间',
        cell: ({ row }) => (
          <span className="num text-xs text-faint whitespace-nowrap">
            {row.original.updated_at.slice(0, 10)}
          </span>
        ),
      },
    ],
    [bankMap, compareIds, toggleCompare, myCards]
  );

  const table = useReactTable({
    data: activities,
    columns,
    state: { columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
  });

  const handleExport = () => {
    const filename = `credit-card-activities-${view}-${dayjs().format('YYYYMMDD')}.csv`;
    downloadCSV(activities, filename);
  };

  return (
    <div className="space-y-4">
      {/* Ningbo Exclusion Notice Banner */}
      {view === 'zj_excl_nb' && excludedNingboCount > 0 && (
        <div
          role="status"
          className="rounded-[12px] bg-panel dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-muted dark:text-[#A1A1A6]"
        >
          <InfoIcon className="w-4 h-4 text-accent shrink-0" />
          <span>
            已按口径排除宁波地区活动 <strong className="text-ink dark:text-[#F5F5F7] num">{excludedNingboCount}</strong>{' '}
            条（含宁波本地法人行专属活动、各大行宁波分行专属活动及显式排除条款）；如需对照请切换「浙江全省」。
          </span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-xs text-muted dark:text-[#A1A1A6] flex items-center gap-2">
          <span>
            筛选结果 <strong className="num text-ink dark:text-[#F5F5F7]">{activities.length}</strong> 条
          </span>
          <span className="text-faint">·</span>
          <span className="text-faint">勾选 2–3 条可横向对比权益，金额与费率以银行公告为准</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className="hidden sm:inline">排序</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="排序方式"
              className="h-8 px-2.5 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-xs text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Column Visibility Config */}
          <div ref={colMenuRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setColMenuOpen((v) => !v)}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-xs font-medium text-ink dark:text-[#F5F5F7] border border-black/[0.06] dark:border-white/10 hover:bg-black/[0.06] dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ColumnsIcon className="w-3.5 h-3.5 text-muted" />
              <span>列配置</span>
            </button>
            {colMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-[12px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/12 shadow-apple dark:shadow-apple-dark p-2 z-30 space-y-1">
                {Object.entries(COLUMN_NAMES).map(([colId, label]) => {
                  const col = table.getColumn(colId);
                  if (!col) return null;
                  return (
                    <label
                      key={colId}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-[8px] text-xs text-ink dark:text-[#F5F5F7] hover:bg-panel dark:hover:bg-white/5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                        className="rounded accent-accent"
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={activities.length === 0}
            onClick={handleExport}
            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-[10px] bg-ink text-white dark:bg-[#F5F5F7] dark:text-black text-xs font-medium hover:opacity-90 disabled:opacity-40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            <span>导出 CSV</span>
          </button>
        </div>
      </div>

      {activities.length === 0 ? (
        <EmptyState onReset={resetFilters} />
      ) : (
        <>
          {/* Desktop Table (>= 768px) */}
          <div className="hidden md:block rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr
                      key={hg.id}
                      className="border-b border-black/[0.06] dark:border-white/10 bg-panel/60 dark:bg-white/[0.02]"
                    >
                      {hg.headers.map((header) => (
                        <th
                          key={header.id}
                          className="px-3.5 py-3 text-[11px] font-semibold text-faint tracking-wide whitespace-nowrap"
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => openDetail(row.original.id, row.original.issuer_code)}
                      className="h-[56px] border-b last:border-b-0 border-black/[0.05] dark:border-white/[0.07] hover:bg-panel/60 dark:hover:bg-white/[0.04] cursor-pointer transition-colors duration-150"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-3.5 py-2.5 text-[13px] align-middle">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Stream (< 768px) */}
          <div className="md:hidden space-y-3">
            {table.getRowModel().rows.map((row) => (
              <ActivityCard
                key={row.original.id}
                activity={row.original}
                bank={bankMap.get(row.original.issuer_code)}
                compared={compareIds.includes(row.original.id)}
                onToggleCompare={toggleCompare}
                onOpenDetail={openDetail}
              />
            ))}
          </div>

          {/* Pagination */}
          {table.getPageCount() > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted">
              <span className="num">
                第 {table.getState().pagination.pageIndex + 1} / {table.getPageCount()} 页（共{' '}
                {activities.length} 条）
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                  className="h-8 px-3 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] disabled:opacity-40 hover:opacity-85 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  上一页
                </button>
                <button
                  type="button"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                  className="h-8 px-3 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-ink dark:text-[#F5F5F7] disabled:opacity-40 hover:opacity-85 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  下一页
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
