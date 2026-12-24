import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import {
  Activity,
  ActivityIndexItem,
  ActivityIndexItemSchema,
  ActivitySchema,
  Bank,
  BankSchema,
  DataManifest,
  ManifestSchema,
} from '../types/activity';

const CACHE_KEY = 'cc_dashboard_data_cache_v1';

interface CachedPayload {
  manifest: DataManifest;
  index: ActivityIndexItem[];
  banks: Bank[];
}

const shardCache = new Map<string, Activity[]>();

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`数据加载失败 (${res.status}): ${url}`);
  }
  return (await res.json()) as T;
}

export async function loadBankShard(issuerCode: string): Promise<Activity[]> {
  const cached = shardCache.get(issuerCode);
  if (cached) return cached;

  const raw = await fetchJson<unknown>(`./data/activities/${encodeURIComponent(issuerCode)}.json`);
  const parsed = z.array(ActivitySchema).parse(raw);
  shardCache.set(issuerCode, parsed);
  return parsed;
}

export async function loadActivityDetail(issuerCode: string, activityId: string): Promise<Activity | null> {
  const shard = await loadBankShard(issuerCode);
  return shard.find((item) => item.id === activityId) ?? null;
}

export async function loadAllShards(shardCodes: string[]): Promise<Activity[]> {
  const results = await Promise.all(shardCodes.map((code) => loadBankShard(code)));
  return results.flat();
}

export interface UseDataResult {
  manifest: DataManifest | null;
  activities: ActivityIndexItem[];
  banks: Bank[];
  loading: boolean;
  error: string | null;
  fromCache: boolean;
  reload: () => void;
}

export function useData(): UseDataResult {
  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [activities, setActivities] = useState<ActivityIndexItem[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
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
        const [rawManifest, rawIndex, rawBanks] = await Promise.all([
          fetchJson<unknown>('./data/manifest.json'),
          fetchJson<unknown>('./data/index.json'),
          fetchJson<unknown>('./data/banks.json'),
        ]);

        const parsedManifest = ManifestSchema.parse(rawManifest);
        const parsedIndex = z.array(ActivityIndexItemSchema).parse(rawIndex);
        const parsedBanks = z.array(BankSchema).parse(rawBanks);

        if (cancelled) return;

        setManifest(parsedManifest);
        setActivities(parsedIndex);
        setBanks(parsedBanks);

        try {
          const payload: CachedPayload = {
            manifest: parsedManifest,
            index: parsedIndex,
            banks: parsedBanks,
          };
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
        } catch {
          // Ignore storage limit errors
        }
      } catch (err) {
        if (cancelled) return;

        // Offline fallback to last valid cache
        try {
          const rawCached = window.localStorage.getItem(CACHE_KEY);
          if (rawCached) {
            const cached = JSON.parse(rawCached) as CachedPayload;
            setManifest(ManifestSchema.parse(cached.manifest));
            setActivities(z.array(ActivityIndexItemSchema).parse(cached.index));
            setBanks(z.array(BankSchema).parse(cached.banks));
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

  return { manifest, activities, banks, loading, error, fromCache, reload };
}
