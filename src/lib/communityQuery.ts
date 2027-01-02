import { pinyin } from 'pinyin-pro';
import {
  Bank,
  CommunityActivity,
  CommunityCategory,
  CommunityPlatform,
  UserCard,
} from '../types/activity';
import { getEffectiveCardBrands } from './myCards';

export interface CommunityFilterOptions {
  search: string;
  banks: string[];
  platform: 'all' | CommunityPlatform | 'local';
  category: 'all' | CommunityCategory;
  onlyMyBanks: boolean;
  myBankCodes: Set<string>;
  myCards?: UserCard[];
  myCardBrands?: Set<string>;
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
    if (options.onlyMyBanks && options.myBankCodes.size > 0) {
      let matched = false;
      if (options.myCards && options.myCards.length > 0) {
        // 精确校验：同发卡行时卡组织必须有交集（避免工行Visa卡命中工行万事达专属攻略）
        const bankCards = options.myCards.filter((c) => c.bankCode === item.issuer_code);
        if (bankCards.length > 0) {
          matched = bankCards.some((c) => {
            const brands = getEffectiveCardBrands(c);
            return (
              item.card_brands.length === 0 ||
              brands.some((b) => item.card_brands.includes(b))
            );
          });
        }
        if (!matched) {
          const isCrossBankTip =
            item.source_platform === 'cardholder' ||
            item.tags.some((t) => t.includes('云闪付') || t.includes('境外') || t.includes('卡组织'));
          if (isCrossBankTip) {
            const heldBrands = new Set(options.myCards.flatMap((c) => getEffectiveCardBrands(c)));
            matched = item.card_brands.some((b) => heldBrands.has(b));
          }
        }
      } else {
        matched = options.myBankCodes.has(item.issuer_code);
      }
      if (!matched) return false;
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
