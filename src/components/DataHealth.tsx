import React, { useMemo } from 'react';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { ActivityIndexItem, Bank, DailySyncRecord, DataManifest } from '../types/activity';
import { BankBadge, ConfidenceBadge } from './Badges';

interface DataHealthProps {
  manifest: DataManifest | null;
  activities: ActivityIndexItem[];
  banks: Bank[];
  syncLog: DailySyncRecord[];
  onInspectActivity: (id: string, issuerCode: string) => void;
  onBack: () => void;
}

interface AnomalyItem {
  activity: ActivityIndexItem;
  reasons: string[];
  severity: 'warn' | 'danger';
}

export const DataHealth: React.FC<DataHealthProps> = ({
  manifest,
  activities,
  banks,
  syncLog,
  onInspectActivity,
  onBack,
}) => {
  const bankMap = useMemo(() => new Map(banks.map((b) => [b.code, b])), [banks]);

  const metrics = useMemo(() => {
    const today = dayjs().startOf('day');
    const activeBanksByTier = (tier: 'T1' | 'T2' | 'T3') =>
      banks.filter((b) => b.tier === tier && b.active);

    const coveredCodes = new Set(activities.map((a) => a.issuer_code));

    const tierCoverage = (['T1', 'T2', 'T3'] as const).map((tier) => {
      const list = activeBanksByTier(tier);
      const covered = list.filter((b) => coveredCodes.has(b.code)).length;
      return {
        tier,
        covered,
        total: list.length,
        pct: list.length > 0 ? Math.round((covered / list.length) * 100) : 0,
      };
    });

    // Required fields completeness check across all activities
    let fieldChecks = 0;
    let fieldPassed = 0;
    for (const a of activities) {
      const checks = [
        Boolean(a.id),
        Boolean(a.issuer_code),
        Boolean(a.title),
        a.activity_types.length > 0,
        Boolean(a.start_date),
        Boolean(a.end_date),
        Boolean(a.summary),
        a.sources_count > 0 && Boolean(a.primary_source_url),
        a.channel.length > 0,
        Boolean(a.updated_at),
      ];
      fieldChecks += checks.length;
      fieldPassed += checks.filter(Boolean).length;
    }
    const completenessPct = fieldChecks > 0 ? ((fieldPassed / fieldChecks) * 100).toFixed(1) : '0.0';

    const verifiedCount = activities.filter((a) => a.confidence.level === 'A').length;
    const verifiedPct =
      activities.length > 0 ? ((verifiedCount / activities.length) * 100).toFixed(1) : '0.0';

    // Bank latest updated_at table
    const bankLastUpdate = banks
      .filter((b) => b.active)
      .map((bank) => {
        const bankActs = activities.filter((a) => a.issuer_code === bank.code);
        let latest: string | null = null;
        for (const a of bankActs) {
          if (!latest || a.updated_at > latest) latest = a.updated_at;
        }
        const staleDays = latest ? Math.max(0, today.diff(dayjs(latest).startOf('day'), 'day')) : null;
        return {
          bank,
          total: bankActs.length,
          active: bankActs.filter((a) => a.status !== 'ended').length,
          latest,
          staleDays,
        };
      })
      .sort((a, b) => {
        if (a.bank.tier !== b.bank.tier) return a.bank.tier.localeCompare(b.bank.tier);
        return b.total - a.total;
      });

    // Anomalies: missing source / missing benefit_score (non-service) / stale > 14d / unverified C
    const anomalies: AnomalyItem[] = [];
    for (const a of activities) {
      const reasons: string[] = [];
      let severity: 'warn' | 'danger' = 'warn';

      if (a.sources_count === 0 || !a.primary_source_url) {
        reasons.push('缺少原文来源链接');
        severity = 'danger';
      }
      if (a.benefit.benefit_score == null) {
        reasons.push('非数值权益（无权益分）');
      }
      const age = today.diff(dayjs(a.updated_at).startOf('day'), 'day');
      if (age > 14 && a.status !== 'ended') {
        reasons.push(`超 14 天未更新（${age} 天）`);
        severity = 'danger';
      }
      if (a.confidence.level !== 'A' && a.status !== 'ended') {
        reasons.push(`复核等级 ${a.confidence.level}（待复核/确认）`);
      }

      if (reasons.length > 0) {
        anomalies.push({ activity: a, reasons, severity });
      }
    }

    return {
      tierCoverage,
      completenessPct,
      verifiedPct,
      verifiedCount,
      bankLastUpdate,
      anomalies,
    };
  }, [activities, banks]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-[#F5F5F7]">
            数据健康与覆盖率看板
          </h1>
          <p className="mt-1 text-sm text-muted dark:text-[#A1A1A6]">
            数据版本 {manifest?.version ?? '—'} · 生成于 {manifest?.generated_at.slice(0, 16).replace('T', ' ') ?? '—'} ·{' '}
            {manifest?.mock ? '结构示例数据' : '真实银行公开活动数据（每日 08:00 自动巡检更新与过期下线）'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="h-9 px-4 rounded-[10px] bg-panel dark:bg-[#1C1C1E] text-xs font-medium text-ink dark:text-[#F5F5F7] hover:opacity-85 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          返回活动看板
        </button>
      </div>

      {/* Top Health Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {metrics.tierCoverage.map((item) => (
          <div
            key={item.tier}
            className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5"
          >
            <div className="text-xs text-muted">{item.tier} 银行覆盖率</div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="num text-2xl font-semibold text-ink dark:text-[#F5F5F7]">
                {item.pct}%
              </span>
              <span className="num text-xs text-faint">
                {item.covered} / {item.total} 家
              </span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-panel dark:bg-white/10 overflow-hidden">
              <div className="h-full rounded-full bg-accent" style={{ width: `${item.pct}%` }} />
            </div>
          </div>
        ))}

        <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
          <div className="text-xs text-muted">必填字段完整率</div>
          <div className="mt-2.5 num text-2xl font-semibold text-[#167934] dark:text-[#5EE07F]">
            {metrics.completenessPct}%
          </div>
          <div className="mt-2 text-[11px] text-faint">目标 ≥ 95%（来源链接 100% 校验）</div>
        </div>

        <div className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
          <div className="text-xs text-muted">A 级已核实占比</div>
          <div className="mt-2.5 num text-2xl font-semibold text-ink dark:text-[#F5F5F7]">
            {metrics.verifiedPct}%
          </div>
          <div className="mt-2 text-[11px] text-faint num">
            {metrics.verifiedCount} / {activities.length} 条（目标 ≥ 70%）
          </div>
        </div>
      </div>

      {/* Daily Auto-Sync Log */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">
            每日定时任务执行记录（自动更新新活动 · 核验真实期限 · 下线过期活动）
          </h2>
          <p className="text-xs text-faint mt-0.5">
            GitHub Actions 每日北京时间 08:00 自动执行 scripts/daily_sync.py：抓取详情页提取真实活动期限，过期活动直接跳过/自动下线，日期未核实的活动隔离至待复核区（当前待复核 {manifest?.pending_review_count ?? 0} 条），不进入有效推荐
          </p>
        </div>

        {syncLog.length === 0 ? (
          <p className="py-6 text-center text-xs text-faint">暂无历史同步日志</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/10 text-[11px] text-faint">
                  <th className="py-2.5 pr-4">执行时间（北京时间）</th>
                  <th className="py-2.5 px-3 text-right">巡检来源（可达/总数）</th>
                  <th className="py-2.5 px-3 text-right">新增有效活动</th>
                  <th className="py-2.5 px-3 text-right">转入待复核</th>
                  <th className="py-2.5 px-3 text-right">拦截过期</th>
                  <th className="py-2.5 px-3 text-right">本次下线过期</th>
                  <th className="py-2.5 pl-3 text-right">累计已下线归档</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {syncLog.slice(0, 10).map((log, idx) => (
                  <tr key={`${log.last_run_at}-${idx}`}>
                    <td className="py-2.5 pr-4 num font-medium text-ink dark:text-[#F5F5F7]">
                      {log.last_run_at.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-2.5 px-3 text-right num text-muted">
                      {log.reachable_sources} / {log.checked_sources}
                    </td>
                    <td className="py-2.5 px-3 text-right num font-semibold text-accent">
                      +{log.newly_added_ids.length}
                    </td>
                    <td className="py-2.5 px-3 text-right num text-muted">
                      {log.pending_review_added_count ?? 0}
                    </td>
                    <td className="py-2.5 px-3 text-right num text-muted">
                      {log.expired_skipped_count ?? 0}
                    </td>
                    <td className="py-2.5 px-3 text-right num text-muted">
                      {log.newly_offline_ids.length}
                    </td>
                    <td className="py-2.5 pl-3 text-right num text-faint">
                      {log.total_offline_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Anomaly & Watch List */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7]">
              待关注与异常清单（{metrics.anomalies.length} 条）
            </h2>
            <p className="text-xs text-faint mt-0.5">
              包含：超 14 天未更新、待复核（B/C 级）、非数值型权益或缺少来源链接的条目
            </p>
          </div>
        </div>

        {metrics.anomalies.length === 0 ? (
          <p className="py-8 text-center text-xs text-faint">全部记录通过健康检查</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/10 text-[11px] text-faint">
                  <th className="py-2.5 pr-4">活动</th>
                  <th className="py-2.5 px-3">银行</th>
                  <th className="py-2.5 px-3">复核</th>
                  <th className="py-2.5 px-3">更新时间</th>
                  <th className="py-2.5 pl-3">关注原因</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                {metrics.anomalies.map(({ activity, reasons, severity }) => (
                  <tr
                    key={activity.id}
                    onClick={() => onInspectActivity(activity.id, activity.issuer_code)}
                    className="hover:bg-panel/60 dark:hover:bg-white/[0.04] cursor-pointer transition"
                  >
                    <td className="py-3 pr-4 font-medium text-ink dark:text-[#F5F5F7]">
                      {activity.title}
                    </td>
                    <td className="py-3 px-3">
                      <BankBadge
                        name={activity.issuer_name}
                        bank={bankMap.get(activity.issuer_code)}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <ConfidenceBadge level={activity.confidence.level} />
                    </td>
                    <td className="py-3 px-3 num text-xs text-faint">
                      {activity.updated_at.slice(0, 10)}
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex flex-wrap gap-1.5">
                        {reasons.map((r) => (
                          <span
                            key={r}
                            className={clsx(
                              'text-[11px] px-2 py-0.5 rounded-full',
                              severity === 'danger'
                                ? 'bg-danger/12 text-danger'
                                : 'bg-warn/15 text-[#9E5E00] dark:text-[#FFB340]'
                            )}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bank Freshness Table */}
      <section className="rounded-[18px] bg-bg dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/10 shadow-apple dark:shadow-apple-dark p-5">
        <h2 className="text-sm font-semibold text-ink dark:text-[#F5F5F7] mb-1">
          各发卡银行更新状态（{metrics.bankLastUpdate.length} 家）
        </h2>
        <p className="text-xs text-faint mb-4">超 7 天未更新标橙，超 14 天标红</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-black/[0.06] dark:border-white/10 text-[11px] text-faint">
                <th className="py-2.5 pr-4">银行</th>
                <th className="py-2.5 px-3">层级 / 分组</th>
                <th className="py-2.5 px-3 text-right">有效活动</th>
                <th className="py-2.5 px-3 text-right">总记录</th>
                <th className="py-2.5 pl-3 text-right">最近更新</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
              {metrics.bankLastUpdate.map((row) => (
                <tr key={row.bank.code}>
                  <td className="py-2.5 pr-4">
                    <BankBadge name={row.bank.name} bank={row.bank} />
                  </td>
                  <td className="py-2.5 px-3 text-xs text-muted">
                    {row.bank.tier} · {row.bank.group}
                  </td>
                  <td className="py-2.5 px-3 text-right num font-medium">{row.active}</td>
                  <td className="py-2.5 px-3 text-right num text-muted">{row.total}</td>
                  <td className="py-2.5 pl-3 text-right num text-xs">
                    {row.latest ? (
                      <span
                        className={clsx(
                          row.staleDays != null && row.staleDays > 14
                            ? 'text-danger font-medium'
                            : row.staleDays != null && row.staleDays > 7
                              ? 'text-[#B36B00] dark:text-[#FFB340] font-medium'
                              : 'text-faint'
                        )}
                      >
                        {row.latest.slice(0, 10)}
                      </span>
                    ) : (
                      <span className="text-faint">暂无活动</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
