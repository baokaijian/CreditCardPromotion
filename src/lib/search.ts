import Fuse from 'fuse.js';
import { pinyin } from 'pinyin-pro';
import { ActivityIndexItem } from '../types/activity';

interface SearchableEntry {
  item: ActivityIndexItem;
  pinyinFull: string;
  pinyinFirst: string;
}

const pinyinCache = new WeakMap<ActivityIndexItem, { full: string; first: string }>();

function getPinyinMeta(item: ActivityIndexItem): { full: string; first: string } {
  const cached = pinyinCache.get(item);
  if (cached) return cached;

  const text = `${item.title} ${item.issuer_name} ${item.card_products.join(' ')} ${item.tags.join(' ')}`;
  const full = pinyin(text, { toneType: 'none', type: 'array' }).join('').toLowerCase();
  const first = pinyin(text, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase();
  const meta = { full, first };
  pinyinCache.set(item, meta);
  return meta;
}

/**
 * 模糊搜索活动（支持中文子串、银行代码、拼音全拼及拼音首字母）
 */
export function searchActivities(list: ActivityIndexItem[], rawQuery: string): ActivityIndexItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return list;

  // Fast exact/substring check including pinyin initials first
  const directMatches: ActivityIndexItem[] = [];
  const remaining: SearchableEntry[] = [];

  for (const item of list) {
    const meta = getPinyinMeta(item);
    const haystack = [
      item.title,
      item.summary,
      item.issuer_name,
      item.issuer_code,
      ...item.card_products,
      ...item.tags,
    ]
      .join(' ')
      .toLowerCase();

    if (haystack.includes(q) || meta.first.includes(q) || meta.full.includes(q)) {
      directMatches.push(item);
    } else {
      remaining.push({ item, pinyinFull: meta.full, pinyinFirst: meta.first });
    }
  }

  if (directMatches.length > 0 || remaining.length === 0) {
    return directMatches;
  }

  // Fallback fuzzy match with Fuse.js
  const fuse = new Fuse(remaining, {
    keys: [
      { name: 'item.title', weight: 0.4 },
      { name: 'item.issuer_name', weight: 0.3 },
      { name: 'item.summary', weight: 0.15 },
      { name: 'pinyinFirst', weight: 0.1 },
      { name: 'pinyinFull', weight: 0.05 },
    ],
    threshold: 0.35,
    ignoreLocation: true,
  });

  return fuse.search(q).map((r) => r.item.item);
}
