import { Activity, ActivityIndexItem, Bank } from '../types/activity';

export interface AppLaunchInfo {
  appName: string;
  primaryScheme: string | null;
  fallbackScheme: string | null;
  unionpayScheme: string | null;
  webUrl: string;
  appStoreUrl: string | null;
  registerKeyword: string;
}

const KNOWN_KEYWORDS = [
  '鲤迎新年',
  '10元风暴',
  '爱购新客礼',
  '天天返现',
  '最红星期五',
  '周三5折',
  '境外返现',
  '境外消费',
  '平安跨年礼',
  '全民消费券',
  '达标笔笔返',
  '全民GO全球',
  '月刷越有礼',
  '红利卡',
  '诗画浙江',
  '丰收互联',
  '红火计划',
  '周三满减',
  '越惠暖冬',
  '双龙信用卡',
  '掌上京彩',
  '苏银生活',
  '奖赏钱',
  'Huawei Card',
  'U选信用卡',
  '百夫长',
];

/**
 * 提取活动在银行 App 内搜索直达报名页的最佳关键词
 */
export function extractRegistrationKeyword(
  activity: Pick<ActivityIndexItem, 'title' | 'tags'>
): string {
  for (const kw of KNOWN_KEYWORDS) {
    if (activity.title.includes(kw)) {
      return kw;
    }
  }
  // Check quoted keyword inside title e.g. “天天返现”
  const quoted = activity.title.match(/[“「]([^”」]{2,12})[”」]/);
  if (quoted?.[1]) {
    return quoted[1];
  }
  if (activity.tags.length > 0 && activity.tags[0].length >= 2) {
    return activity.tags[0];
  }
  return activity.title.replace(/（.*?）|\(.*?\)/g, '').slice(0, 12).trim();
}

/**
 * 构建银行 App 唤起及报名跳转信息（含 iOS URL Scheme、云闪付直达、官网兜底）
 */
export function buildAppLaunchInfo(
  activity: Pick<Activity, 'title' | 'tags' | 'channel' | 'issuer_name'> & {
    sources?: Array<{ url: string }>;
    primary_source_url?: string;
  },
  bank?: Bank
): AppLaunchInfo {
  const webUrl =
    activity.sources?.[0]?.url ||
    activity.primary_source_url ||
    bank?.official_url ||
    '';

  const supportsUnionPay = activity.channel.includes('unionpay');
  const registerKeyword = extractRegistrationKeyword(activity);

  return {
    appName: bank?.app_name ?? `${activity.issuer_name}官方 App`,
    primaryScheme: bank?.app_scheme ?? null,
    fallbackScheme: bank?.fallback_scheme ?? null,
    unionpayScheme: supportsUnionPay ? 'upwallet://' : null,
    webUrl,
    appStoreUrl: bank?.app_store_url ?? null,
    registerKeyword,
  };
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export async function copyKeywordToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export interface LaunchCallbackResult {
  status: 'launched' | 'fallback';
  copiedKeyword: boolean;
}

/**
 * 尝试在 iOS / 移动端通过 URL Scheme 唤起银行 App；
 * 同时自动复制活动报名关键词便于直达搜索报名；
 * 若 1.8 秒内页面未切后台（未安装 App 或桌面浏览器），回调 fallback 展示网页兜底与下载入口。
 */
export async function launchBankApp(
  scheme: string,
  registerKeyword: string,
  onResult: (res: LaunchCallbackResult) => void
): Promise<void> {
  const copiedKeyword = await copyKeywordToClipboard(registerKeyword);

  if (typeof window === 'undefined' || !scheme) {
    onResult({ status: 'fallback', copiedKeyword });
    return;
  }

  let settled = false;
  const markLaunched = () => {
    if (settled) return;
    settled = true;
    cleanup();
    onResult({ status: 'launched', copiedKeyword });
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      markLaunched();
    }
  };
  const onPageHide = () => markLaunched();

  const timer = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    cleanup();
    onResult({ status: 'fallback', copiedKeyword });
  }, 1800);

  const cleanup = () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  // Use native location navigation for iOS Safari URL Scheme compatibility
  window.location.href = scheme;
}
