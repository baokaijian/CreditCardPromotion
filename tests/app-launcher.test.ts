import { describe, expect, it } from 'vitest';
import { buildAppLaunchInfo, extractRegistrationKeyword } from '../src/lib/appLauncher';
import { Bank } from '../src/types/activity';

const cmbBank: Bank = {
  code: 'CMB',
  name: '招商银行',
  short_name: '招商银行',
  tier: 'T1',
  group: '股份行',
  region: '440300',
  color: '#D9261C',
  active: true,
  official_url: 'https://cc.cmbchina.com/',
  app_name: '掌上生活 App',
  app_scheme: 'cmblife://',
  app_store_url: 'https://apps.apple.com/cn/search?term=%E6%8E%8C%E4%B8%8A%E7%94%9F%E6%B4%BB',
};

describe('appLauncher.ts 银行 App 唤起与报名关键词提取', () => {
  it('能从活动标题提取精准报名关键词', () => {
    expect(
      extractRegistrationKeyword({
        title: '鲤迎新年（2026年末“10元风暴”升级版）',
        tags: ['10元风暴'],
      })
    ).toBe('鲤迎新年');

    expect(
      extractRegistrationKeyword({
        title: '农行“天天返现”快捷支付满18元随机返现',
        tags: ['天天返现'],
      })
    ).toBe('天天返现');
  });

  it('构建招行活动唤起信息时返回 cmblife:// 与官网兜底', () => {
    const info = buildAppLaunchInfo(
      {
        title: '鲤迎新年（2026年末“10元风暴”升级版）',
        tags: ['10元风暴'],
        channel: ['official_site', 'app'],
        issuer_name: '招商银行',
        sources: [{ url: 'https://cc.cmbchina.com/' }],
      },
      cmbBank
    );

    expect(info.appName).toBe('掌上生活 App');
    expect(info.primaryScheme).toBe('cmblife://');
    expect(info.unionpayScheme).toBeNull();
    expect(info.webUrl).toBe('https://cc.cmbchina.com/');
    expect(info.registerKeyword).toBe('鲤迎新年');
  });

  it('支持云闪付渠道的活动同时提供 upwallet:// 唤起协议', () => {
    const info = buildAppLaunchInfo(
      {
        title: '丰收银联信用卡叠加浙江银联“红火计划”及文旅消费券',
        tags: ['浙江专属', '云闪付'],
        channel: ['app', 'unionpay'],
        issuer_name: '浙江农商联合银行',
        primary_source_url: 'https://www.zj96596.com/',
      },
      {
        ...cmbBank,
        code: 'ZJRCU',
        name: '浙江农商联合银行',
        app_name: '丰收互联 App',
        app_scheme: 'zjrcu-mfs://',
      }
    );

    expect(info.primaryScheme).toBe('zjrcu-mfs://');
    expect(info.unionpayScheme).toBe('upwallet://');
    expect(info.registerKeyword).toBe('红火计划');
  });
});
