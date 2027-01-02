import { pinyin } from 'pinyin-pro';
import {
  Bank,
  CommunityActivity,
  CommunityCategory,
  CommunityPlatform,
} from '../types/activity';

export interface CommunityFilterOptions {
  search: string;
  banks: string[];
  platform: 'all' | CommunityPlatform | 'local';
  category: 'all' | CommunityCategory;
  onlyMyBanks: boolean;
  myBankCodes: Set<string>;
  showEnded: boolean;
}

const pinyinCache = new WeakMap<CommunityActivity, { full: string; first: string }>();

function getCommunityPinyin(item: CommunityActivity, bankShortName: string): { full: string; first: string } {
  const cached = pinyinCache.get(item);
  if (cached) return cached;
  const text = `${item.title} ${item.issuer_name} ${bankShortName} ${item.card_products.join(' ')} ${item.tags.join(' ')}`;
  const full = pinyin(text, { toneType: 'none', type: 'array' }).join('').toLowerCase();
  const first = pinyin(text, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase();
  const meta = { full, first };
  pinyinCache.set(item, meta);
  return meta;
}

export function filterCommunityActivities(
  items: CommunityActivity[],
  options: CommunityFilterOptions,
  bankMap?: Map<string, Bank>
): CommunityActivity[] {
  const tokens = options.search
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return items.filter((item) => {
    if (!options.showEnded && item.status === 'ended') return false;
    if (options.platform === 'local' && !item.is_local_user_note) return false;
    if (
      options.platform !== 'all' &&
      options.platform !== 'local' &&
      item.source_platform !== options.platform
    ) {
      return false;
    }
    if (options.category !== 'all' && item.category !== options.category) return false;
    if (options.banks.length > 0 && !options.banks.includes(item.issuer_code)) return false;
    if (
      options.onlyMyBanks &&
      options.myBankCodes.size > 0 &&
      !options.myBankCodes.has(item.issuer_code)
    ) {
      return false;
    }
    if (tokens.length > 0) {
      const bank = bankMap?.get(item.issuer_code);
      const shortName = bank?.short_name ?? '';
      const py = getCommunityPinyin(item, shortName);
      const hay = [
        item.title,
        item.issuer_name,
        shortName,
        item.issuer_code,
        py.full,
        py.first,
        item.summary,
        item.entry_path,
        item.community_feedback,
        item.source_board,
        ...item.card_products,
        ...item.card_brands,
        ...item.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
}
