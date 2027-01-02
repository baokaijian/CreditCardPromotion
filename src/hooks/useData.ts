import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { deriveStatus } from '../lib/status';
import {
  Activity,
  ActivityIndexItem,
  ActivityIndexItemSchema,
  ActivitySchema,
  Bank,
  BankSchema,
  CommunityActivity,
  CommunityActivitySchema,
  DailySyncRecord,
  DailySyncRecordSchema,
  DataManifest,
  ManifestSchema,
} from '../types/activity';

const CACHE_KEY = 'cc_dashboard_data_cache_v3';

interface CachedPayload {
  manifest: DataManifest;
  index: ActivityIndexItem[];
  banks: Bank[];
  syncLog: DailySyncRecord[];
  community: CommunityActivity[];
}

const shardCache = new Map<string, Activity[]>();

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`数据加载失败 (${res.status}): ${url}`);
  }
  return (await res.json()) as T;
}

function refreshLiveStatus<
  T extends { start_date: string; end_date: string; is_long_term: boolean; status: Activity['status']; is_new?: boolean },
>(item: T): T {
  const effectiveEnd = item.is_long_term ? '2099-12-31' : item.end_date;
  const liveStatus = deriveStatus(item.start_date, effectiveEnd);
  const liveIsNew = liveStatus === 'ended' ? false : item.is_new;
  if (liveStatus === item.status && liveIsNew === item.is_new) return item;
  return { ...item, status: liveStatus, is_new: liveIsNew };
}

export async function loadBankShard(issuerCode: string): Promise<Activity[]> {
  const cached = shardCache.get(issuerCode);
  if (cached) return cached;

  const raw = await fetchJson<unknown>(`./data/activities/${encodeURIComponent(issuerCode)}.json`);
  const parsed = z.array(ActivitySchema).parse(raw).map(refreshLiveStatus);
  shardCache.set(issuerCode, parsed);
  return parsed;
}

export async function loadActivityDetail(issuerCode: string, activityId: string): Promise<Activity | null> {
  const shard = await loadBankShard(issuerCode);
  return shard.find((item) => item.id === activityId) ?? null;
}

export interface UseDataResult {
  manifest: DataManifest | null;
  activities: ActivityIndexItem[];
  communityActivities: CommunityActivity[];
  banks: Bank[];
  syncLog: DailySyncRecord[];
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  reload: () => void;
}

export function useData(): UseDataResult {
  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [activities, setActivities] = useState<ActivityIndexItem[]>([]);
  const [communityActivities, setCommunityActivities] = useState<CommunityActivity[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [syncLog, setSyncLog] = useState<DailySyncRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => {
    shardCache.clear();
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setFromCache(false);

      try {
        const [rawManifest, rawIndex, rawBanks, rawSyncLog, rawCommunity] = await Promise.all([
          fetchJson<unknown>('./data/manifest.json'),
          fetchJson<unknown>('./data/index.json'),
          fetchJson<unknown>('./data/banks.json'),
          fetchJson<unknown>('./data/sync_log.json').catch(() => []),
          fetchJson<unknown>('./data/community.json').catch(() => []),
        ]);

        const parsedManifest = ManifestSchema.parse(rawManifest);
        const parsedIndex = z.array(ActivityIndexItemSchema).parse(rawIndex).map(refreshLiveStatus);
        const parsedBanks = z.array(BankSchema).parse(rawBanks);
        const parsedSyncLog = z.array(DailySyncRecordSchema).catch([]).parse(rawSyncLog);
        const parsedCommunity = z
          .array(CommunityActivitySchema)
          .catch([])
          .parse(rawCommunity)
          .map(refreshLiveStatus);

        if (cancelled) return;

        setManifest(parsedManifest);
        setActivities(parsedIndex);
        setCommunityActivities(parsedCommunity);
        setBanks(parsedBanks);
        setSyncLog(parsedSyncLog);

        try {
          const payload: CachedPayload = {
            manifest: parsedManifest,
            index: parsedIndex,
            banks: parsedBanks,
            syncLog: parsedSyncLog,
            community: parsedCommunity,
          };
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
        } catch {
          // Ignore storage limit errors
        }
      } catch (err) {
        if (cancelled) return;

        try {
          const rawCached = window.localStorage.getItem(CACHE_KEY);
          if (rawCached) {
            const cached = JSON.parse(rawCached) as CachedPayload;
            setManifest(ManifestSchema.parse(cached.manifest));
            setActivities(z.array(ActivityIndexItemSchema).parse(cached.index).map(refreshLiveStatus));
            setCommunityActivities(
              z
                .array(CommunityActivitySchema)
                .catch([])
                .parse(cached.community ?? [])
                .map(refreshLiveStatus)
            );
            setBanks(z.array(BankSchema).parse(cached.banks));
            setSyncLog(z.array(DailySyncRecordSchema).catch([]).parse(cached.syncLog ?? []));
            setFromCache(true);
            setLoading(false);
            return;
          }
        } catch {
          // Cache invalid
        }

        const message = err instanceof Error ? err.message : '数据文件读取或校验失败';
        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  return { manifest, activities, communityActivities, banks, syncLog, loading, error, fromCache, reload };
}
