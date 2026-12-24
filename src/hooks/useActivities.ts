import { useMemo } from 'react';
import dayjs from 'dayjs';
import { filterActivities, sortActivities } from '../lib/query';
import { countExcluded, inScope } from '../lib/scope';
import { ActivityIndexItem, Bank, DataManifest } from '../types/activity';
import { useFilters } from './useFilters';

export interface KpiMetrics {
  totalNonEnded: number;
  activeCount: number;
  coveredBanks: number;
  targetBanks: number;
  addedThisWeek: number;
  newCount: number;
  endingSoonCount: number;
  latestUpdatedAt: string | null;
  freshnessDays: number | null;
}

export function useActivities(
  allActivities: ActivityIndexItem[],
  banks: Bank[],
  manifest: DataManifest | null
) {
  const view = useFilters((s) => s.view);
  const selectedBanks = useFilters((s) => s.banks);
  const types = useFilters((s) => s.types);
  const statuses = useFilters((s) => s.statuses);
  const timePreset = useFilters((s) => s.timePreset);
  const dateFrom = useFilters((s) => s.dateFrom);
  const dateTo = useFilters((s) => s.dateTo);
  const minScore = useFilters((s) => s.minScore);
  const search = useFilters((s) => s.search);
  const onlyNew = useFilters((s) => s.onlyNew);
  const sort = useFilters((s) => s.sort);

  const scopedActivities = useMemo(
    () => allActivities.filter((a) => inScope(a, view)),
    [allActivities, view]
  );

  const newActivitiesInScope = useMemo(
    () =>
      scopedActivities
        .filter((a) => a.is_new && a.status !== 'ended')
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [scopedActivities]
  );

  const filteredActivities = useMemo(
    () =>
      filterActivities(
        allActivities,
        {
          banks: selectedBanks,
          types,
          statuses,
          timePreset,
          dateFrom,
          dateTo,
          minScore,
          search,
          onlyNew,
        },
        view
      ),
    [allActivities, selectedBanks, types, statuses, timePreset, dateFrom, dateTo, minScore, search, onlyNew, view]
  );

  const sortedActivities = useMemo(
    () => sortActivities(filteredActivities, sort),
    [filteredActivities, sort]
  );

  const excludedNingboCount = useMemo(
    () => countExcluded(allActivities, view, statuses.includes('ended')),
    [allActivities, view, statuses]
  );

  const kpi = useMemo<KpiMetrics>(() => {
    const nonEnded = filteredActivities.filter((a) => a.status !== 'ended');
    const activeCount = filteredActivities.filter(
      (a) => a.status === 'active' || a.status === 'ending_soon'
    ).length;
    const endingSoonCount = filteredActivities.filter((a) => a.status === 'ending_soon').length;
    const newCount = nonEnded.filter((a) => a.is_new).length;
    const coveredSet = new Set(nonEnded.map((a) => a.issuer_code));

    const targetBanks =
      banks.filter((b) => (b.tier === 'T1' || b.tier === 'T2') && b.active).length ||
      (manifest ? manifest.coverage.T1.total + manifest.coverage.T2.total : 30);

    const weekAgo = dayjs().subtract(7, 'day').startOf('day');
    const addedThisWeek = nonEnded.filter((a) => dayjs(a.created_at).isAfter(weekAgo)).length;

    let latest: string | null = null;
    for (const a of filteredActivities.length > 0 ? filteredActivities : scopedActivities) {
      if (!latest || a.updated_at > latest) {
        latest = a.updated_at;
      }
    }
    const freshnessDays = latest
      ? Math.max(0, dayjs().startOf('day').diff(dayjs(latest).startOf('day'), 'day'))
      : null;

    return {
      totalNonEnded: nonEnded.length,
      activeCount,
      coveredBanks: coveredSet.size,
      targetBanks,
      addedThisWeek,
      newCount,
      endingSoonCount,
      latestUpdatedAt: latest,
      freshnessDays,
    };
  }, [filteredActivities, scopedActivities, banks, manifest]);

  return {
    scopedActivities,
    newActivitiesInScope,
    filteredActivities,
    sortedActivities,
    excludedNingboCount,
    kpi,
  };
}
