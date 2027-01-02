import { UserCardLevel } from '../types/activity';

export interface BankCardCatalogItem {
  id: string;
  bankCode: string;
  name: string;
  level: UserCardLevel;
  brands: string[];
  aliases?: string[];
}

/**
 * 全量银行主流信用卡标准目录（覆盖 18 家 T1 全国性银行 + 12 家 T2 浙江法人银行 + 8 家 T3 城商/外资/宁波行）。
 * 严格遵循真实卡组织规则：单张卡绝不同时包含多个互斥国际卡组织（Visa / Mastercard / AMEX / JCB），
 * 同系列不同卡组织版本拆分为独立卡片条目，确保活动匹配 100% 精确不串台。
 */
export const CURATED_BANK_CARDS: BankCardCatalogItem[] = [
  // ======================== T1 国有六大行 ========================
  // 1. 中国工商银行 ICBC
  { id: 'ICBC-BLACK-UP', bankCode: 'ICBC', name: '工银黑金卡 / 私人银行钻石卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'ICBC-MC-CHIP', bankCode: 'ICBC', name: '工银万事达双应用芯片白金卡', level: 'platinum', brands: ['Mastercard'] },
  { id: 'ICBC-PEONY-PLAT', bankCode: 'ICBC', name: '工银牡丹白金卡 / 超惠真金白金', level: 'platinum', brands: ['银联'] },
  { id: 'ICBC-GLOBAL-VISA', bankCode: 'ICBC', name: '工银环球旅行Plus信用卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'ICBC-GLOBAL-MC', bankCode: 'ICBC', name: '工银环球旅行Plus信用卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'ICBC-STUDY-VISA', bankCode: 'ICBC', name: '工银留学信用卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'ICBC-AIRLINE', bankCode: 'ICBC', name: '工银国航 / 东航 / 南航 / 香格里拉联名卡', level: 'travel', brands: ['银联'] },
  { id: 'ICBC-CAR', bankCode: 'ICBC', name: '工银爱车Plus信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'ICBC-WUJIE', bankCode: 'ICBC', name: '工银银联无界数字信用卡', level: 'cobrand', brands: ['银联'], aliases: ['无界卡'] },
  { id: 'ICBC-COBRAND', bankCode: 'ICBC', name: '工银奋斗专 / 京东 / 微信联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'ICBC-YOUTH', bankCode: 'ICBC', name: '工银星座卡 / 青春校园卡（银联）', level: 'youth', brands: ['银联'] },
  { id: 'ICBC-STANDARD', bankCode: 'ICBC', name: '工行个人标准普金信用卡', level: 'standard', brands: ['银联'], aliases: ['工行个人信用卡'] },
  { id: 'ICBC-OFFICIAL', bankCode: 'ICBC', name: '工银公务卡', level: 'official', brands: ['银联'] },

  // 2. 中国农业银行 ABC
  { id: 'ABC-DIAMOND', bankCode: 'ABC', name: '农行尊然钻石 / 私人银行卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'ABC-JINGCUI', bankCode: 'ABC', name: '农行尊然白金卡（精粹白）', level: 'platinum', brands: ['银联'], aliases: ['精粹白'] },
  { id: 'ABC-YOURANYUE', bankCode: 'ABC', name: '农行悠然悦 / 悠然白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'ABC-AIRLINE', bankCode: 'ABC', name: '农行国航 / 东航 / 南航 / 吉祥航司白金卡', level: 'travel', brands: ['银联'] },
  { id: 'ABC-GLOBAL-VISA', bankCode: 'ABC', name: '农行全球支付白金卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'ABC-GLOBAL-MC', bankCode: 'ABC', name: '农行全球支付芯片卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'ABC-CAR', bankCode: 'ABC', name: '农行车主白金卡 / 乐分易车主卡', level: 'car_owner', brands: ['银联'] },
  { id: 'ABC-COBRAND', bankCode: 'ABC', name: '农行京东 / 美团 / 国家宝藏联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'ABC-YOUTH', bankCode: 'ABC', name: '农行漂亮升级妈妈卡 / 燃梦青春卡', level: 'youth', brands: ['银联'] },
  { id: 'ABC-STANDARD', bankCode: 'ABC', name: '农行个人标准普金信用卡', level: 'standard', brands: ['银联'], aliases: ['农行个人信用卡'] },
  { id: 'ABC-OFFICIAL', bankCode: 'ABC', name: '农行金穗公务卡', level: 'official', brands: ['银联'] },

  // 3. 中国银行 BOC
  { id: 'BOC-WORLD-ELITE', bankCode: 'BOC', name: '中银长城万事达世界之极卡', level: 'diamond', brands: ['Mastercard'], aliases: ['世界之极'] },
  { id: 'BOC-INFINITE-VISA', bankCode: 'BOC', name: '长城私人银行 / Visa无限卡', level: 'diamond', brands: ['Visa'] },
  { id: 'BOC-DIAMOND-UP', bankCode: 'BOC', name: '长城银联钻石卡', level: 'diamond', brands: ['银联'] },
  { id: 'BOC-PLAT', bankCode: 'BOC', name: '长城白金卡 / 数字白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'BOC-STUDY-VISA', bankCode: 'BOC', name: '长城卓隽留学 / 环球通全币种卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'BOC-STUDY-MC', bankCode: 'BOC', name: '长城卓隽留学 / 环球通全币种卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'BOC-JCB-PLAT', bankCode: 'BOC', name: '中银长城JCB招财猫白金卡', level: 'overseas', brands: ['JCB'] },
  { id: 'BOC-AIRLINE', bankCode: 'BOC', name: '中银国航 / 南航 / 东航商旅联名卡', level: 'travel', brands: ['银联'] },
  { id: 'BOC-CAR', bankCode: 'BOC', name: '中银爱驾汽车信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'BOC-COBRAND', bankCode: 'BOC', name: '中银冬奥 / 美团 / 京东联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'BOC-YOUTH', bankCode: 'BOC', name: '中银赞卡 / 青春主题信用卡', level: 'youth', brands: ['银联'] },
  { id: 'BOC-STANDARD', bankCode: 'BOC', name: '中行个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'BOC-OFFICIAL', bankCode: 'BOC', name: '中银公务卡', level: 'official', brands: ['银联'] },

  // 4. 中国建设银行 CCB
  { id: 'CCB-DASHAN', bankCode: 'CCB', name: '龙卡尊享白金卡（大山白）/ 银联钻石卡', level: 'diamond', brands: ['银联'], aliases: ['大山白'] },
  { id: 'CCB-WORLD-ELITE', bankCode: 'CCB', name: '龙卡万事达世界之极 / 全球智尊卡', level: 'diamond', brands: ['Mastercard'] },
  { id: 'CCB-FAMILY', bankCode: 'CCB', name: '龙卡家庭挚爱白金卡', level: 'platinum', brands: ['银联'], aliases: ['家庭挚爱'] },
  { id: 'CCB-MUSE-VISA', bankCode: 'CCB', name: '龙卡MUSE / 全球支付信用卡（Visa单标）', level: 'overseas', brands: ['Visa'] },
  { id: 'CCB-GLOBAL-MC', bankCode: 'CCB', name: '龙卡全球支付 / 双应用芯片卡（万事达单标）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CCB-AIRLINE', bankCode: 'CCB', name: '龙卡东航 / 国航 / 南航商旅白金卡', level: 'travel', brands: ['银联'] },
  { id: 'CCB-CAR', bankCode: 'CCB', name: '龙卡汽车卡 / 车主生活卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CCB-WUJIE', bankCode: 'CCB', name: '建行龙卡银联无界数字信用卡', level: 'cobrand', brands: ['银联'], aliases: ['无界卡'] },
  { id: 'CCB-COBRAND', bankCode: 'CCB', name: '龙卡京东 / 腾讯超V / 盒马联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CCB-YOUTH', bankCode: 'CCB', name: '龙卡正青春 / 变形金刚主题卡', level: 'youth', brands: ['银联'] },
  { id: 'CCB-STANDARD', bankCode: 'CCB', name: '建行龙卡标准普金信用卡', level: 'standard', brands: ['银联'], aliases: ['建行龙卡信用卡'] },
  { id: 'CCB-OFFICIAL', bankCode: 'CCB', name: '建行龙卡公务卡', level: 'official', brands: ['银联'] },

  // 5. 交通银行 BANKCOMM
  { id: 'BCM-DIAMOND', bankCode: 'BANKCOMM', name: '交行银联钻石卡 / 沃德黑金卡', level: 'diamond', brands: ['银联'] },
  { id: 'BCM-QILIN-UP', bankCode: 'BANKCOMM', name: '交行标准白金卡（白麒麟·银联）', level: 'platinum', brands: ['银联'], aliases: ['白麒麟'] },
  { id: 'BCM-QILIN-VISA', bankCode: 'BANKCOMM', name: '交行标准白金卡（白麒麟·银联Visa双标）', level: 'platinum', brands: ['银联', 'Visa'] },
  { id: 'BCM-YOUYI', bankCode: 'BANKCOMM', name: '交行优逸白金卡 / 怡然白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'BCM-AIRLINE', bankCode: 'BANKCOMM', name: '交行东航 / 国航 / 南航联名白金卡', level: 'travel', brands: ['银联'] },
  { id: 'BCM-GLOBAL-VISA', bankCode: 'BANKCOMM', name: '交行环球白金卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'BCM-GLOBAL-MC', bankCode: 'BANKCOMM', name: '交行环球白金卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'BCM-CAR', bankCode: 'BANKCOMM', name: '交行最红车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'BCM-COBRAND', bankCode: 'BANKCOMM', name: '交行沃尔玛 / 腾讯超V / 盒马联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'BCM-YOUTH', bankCode: 'BANKCOMM', name: '交行蜜卡 / Y-POWER年轻卡', level: 'youth', brands: ['银联'] },
  { id: 'BCM-STANDARD', bankCode: 'BANKCOMM', name: '交通银行个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'BCM-OFFICIAL', bankCode: 'BANKCOMM', name: '交通银行公务卡', level: 'official', brands: ['银联'] },

  // 6. 中国邮政储蓄银行 PSBC
  { id: 'PSBC-DIAMOND', bankCode: 'PSBC', name: '邮储鼎雅 / 鼎致钻石高端卡', level: 'diamond', brands: ['银联'] },
  { id: 'PSBC-DINGZHI', bankCode: 'PSBC', name: '邮储鼎致白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'PSBC-TRAVEL', bankCode: 'PSBC', name: '邮储商旅白金卡 / 携程联名卡', level: 'travel', brands: ['银联'] },
  { id: 'PSBC-GLOBAL-VISA', bankCode: 'PSBC', name: '邮储全币种国际信用卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'PSBC-GLOBAL-MC', bankCode: 'PSBC', name: '邮储全币种国际信用卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'PSBC-CAR', bankCode: 'PSBC', name: '邮储车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'PSBC-COBRAND', bankCode: 'PSBC', name: '邮储瑞幸 / 腾讯联名信用卡', level: 'cobrand', brands: ['银联'] },
  { id: 'PSBC-YOUTH', bankCode: 'PSBC', name: '邮储小熊卡 / 青春主题卡', level: 'youth', brands: ['银联'] },
  { id: 'PSBC-STANDARD', bankCode: 'PSBC', name: '邮储个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'PSBC-OFFICIAL', bankCode: 'PSBC', name: '邮储公务卡', level: 'official', brands: ['银联'] },

  // ======================== T1 十二家全国性股份行 ========================
  // 7. 招商银行 CMB
  { id: 'CMB-CENTURION-BLACK', bankCode: 'CMB', name: '百夫长黑金卡', level: 'diamond', brands: ['AMEX'], aliases: ['百夫长', '美国运通百夫长黑金', '黑金卡'] },
  { id: 'CMB-DIAMOND', bankCode: 'CMB', name: '钻石信用卡（银联）', level: 'diamond', brands: ['银联'], aliases: ['钻石卡'] },
  { id: 'CMB-INFINITE', bankCode: 'CMB', name: 'Visa无限卡', level: 'diamond', brands: ['Visa'], aliases: ['无限卡'] },
  { id: 'CMB-CENTURION-PLAT', bankCode: 'CMB', name: '百夫长白金卡', level: 'platinum', brands: ['AMEX'], aliases: ['百夫长', '美国运通百夫长白金', '招行百夫长'] },
  { id: 'CMB-CLASSIC-PLAT', bankCode: 'CMB', name: '经典白金卡（银联+Visa双标）', level: 'platinum', brands: ['银联', 'Visa'], aliases: ['经典白'] },
  { id: 'CMB-FREE-LIFE-PLAT', bankCode: 'CMB', name: '自由人生白金卡（鸟白）', level: 'platinum', brands: ['银联'], aliases: ['自由人生白金卡', '鸟白'] },
  { id: 'CMB-MC-WORLD', bankCode: 'CMB', name: '招行万事达世界卡 / 双应用芯片卡', level: 'platinum', brands: ['Mastercard'] },
  { id: 'CMB-ALL-VISA', bankCode: 'CMB', name: '全币种国际白金卡（Visa单标）', level: 'overseas', brands: ['Visa'] },
  { id: 'CMB-ALL-MC', bankCode: 'CMB', name: '全币种国际白金卡（万事达单标）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CMB-AIRLINE', bankCode: 'CMB', name: '招行国航 / 东航 / 南航 / 厦航联名卡', level: 'travel', brands: ['银联'] },
  { id: 'CMB-CAR', bankCode: 'CMB', name: '招行CarCard汽车信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CMB-COBRAND', bankCode: 'CMB', name: '招行银联宠物卡 / B站 / 微博联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CMB-YOUTH', bankCode: 'CMB', name: '招行YOUNG卡 / 精致女性卡', level: 'youth', brands: ['银联'] },
  { id: 'CMB-STANDARD', bankCode: 'CMB', name: '招商银行标准普金信用卡', level: 'standard', brands: ['银联'], aliases: ['招商银行个人信用卡'] },
  { id: 'CMB-OFFICIAL', bankCode: 'CMB', name: '招商银行公务卡', level: 'official', brands: ['银联'] },

  // 8. 浦发银行 SPDB
  { id: 'SPDB-SUPER-PLAT', bankCode: 'SPDB', name: '浦发美国运通超白金卡', level: 'diamond', brands: ['AMEX'], aliases: ['超白金'] },
  { id: 'SPDB-AE-PLAT', bankCode: 'SPDB', name: '浦发美国运通白金卡（AE白）', level: 'platinum', brands: ['AMEX'], aliases: ['AE白'] },
  { id: 'SPDB-MC-WORLD', bankCode: 'SPDB', name: '浦发万事达无价世界卡 / 红沙宣', level: 'overseas', brands: ['Mastercard'] },
  { id: 'SPDB-AIRLINE', bankCode: 'SPDB', name: '浦发东航 / 日航 / 吉祥商旅联名卡', level: 'travel', brands: ['银联'] },
  { id: 'SPDB-CAR-UP', bankCode: 'SPDB', name: '浦发银联车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'SPDB-CAR-AE', bankCode: 'SPDB', name: '浦发美国运通车主信用卡', level: 'car_owner', brands: ['AMEX'] },
  { id: 'SPDB-COBRAND', bankCode: 'SPDB', name: '浦发B站 / 美团 / 饿了么联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'SPDB-YOUTH', bankCode: 'SPDB', name: '浦发青春卡 / 美丽女人卡', level: 'youth', brands: ['银联'] },
  { id: 'SPDB-STANDARD', bankCode: 'SPDB', name: '浦发个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'SPDB-OFFICIAL', bankCode: 'SPDB', name: '浦发公务卡', level: 'official', brands: ['银联'] },

  // 9. 中信银行 CITICB
  { id: 'CITIC-DIAMOND', bankCode: 'CITICB', name: '中信银联钻石卡', level: 'diamond', brands: ['银联'] },
  { id: 'CITIC-INFINITE', bankCode: 'CITICB', name: '中信私人银行Visa无限卡', level: 'diamond', brands: ['Visa'] },
  { id: 'CITIC-PLAT', bankCode: 'CITICB', name: '中信悦卡白金 / 尊贵白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'CITIC-MARRIOTT', bankCode: 'CITICB', name: '中信万豪旅享家 / 航司联名卡（银联）', level: 'travel', brands: ['银联'] },
  { id: 'CITIC-VISA-GLOBAL', bankCode: 'CITICB', name: '中信Visa境外返现信用卡', level: 'overseas', brands: ['Visa'] },
  { id: 'CITIC-MC-IPLAT', bankCode: 'CITICB', name: '中信万事达i白金卡（境外返现）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CITIC-CAR', bankCode: 'CITICB', name: '中信车主白金卡 / 途虎联名卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CITIC-COBRAND', bankCode: 'CITICB', name: '中信京东PLUS / 淘宝 / 华为联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CITIC-YOUTH', bankCode: 'CITICB', name: '中信颜卡 / 银联年轻主题卡', level: 'youth', brands: ['银联'] },
  { id: 'CITIC-STANDARD', bankCode: 'CITICB', name: '中信个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'CITIC-OFFICIAL', bankCode: 'CITICB', name: '中信公务卡', level: 'official', brands: ['银联'] },

  // 10. 中国光大银行 CEBBANK
  { id: 'CEB-DIAMOND', bankCode: 'CEBBANK', name: '光大阳光钻石卡 / 孝心卓越白金卡', level: 'diamond', brands: ['银联'] },
  { id: 'CEB-PLAT', bankCode: 'CEBBANK', name: '光大孝心标准白 / 菁英白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'CEB-AIRLINE', bankCode: 'CEBBANK', name: '光大海航 / 凯撒商旅联名卡', level: 'travel', brands: ['银联'] },
  { id: 'CEB-VISA-FU', bankCode: 'CEBBANK', name: '光大Visa福主题信用卡（跨境留学）', level: 'overseas', brands: ['Visa'] },
  { id: 'CEB-CAR', bankCode: 'CEBBANK', name: '光大中青旅 / 车主白金卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CEB-COBRAND', bankCode: 'CEBBANK', name: '光大抖音 / 京东 / 美团联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CEB-YOUTH', bankCode: 'CEBBANK', name: '光大炎黄 / 青春时尚主题卡', level: 'youth', brands: ['银联'] },
  { id: 'CEB-STANDARD', bankCode: 'CEBBANK', name: '光大个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'CEB-OFFICIAL', bankCode: 'CEBBANK', name: '光大公务卡', level: 'official', brands: ['银联'] },

  // 11. 华夏银行 HXBBANK
  { id: 'HXB-DIAMOND', bankCode: 'HXBBANK', name: '华夏银联钻石卡 / 私人银行卡', level: 'diamond', brands: ['银联'] },
  { id: 'HXB-SAFARI', bankCode: 'HXBBANK', name: '华夏美国运通Safari白金卡', level: 'platinum', brands: ['AMEX'], aliases: ['Safari'] },
  { id: 'HXB-YOUXIANG', bankCode: 'HXBBANK', name: '华夏优享白金卡 / 尊尚白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'HXB-TRAVEL', bankCode: 'HXBBANK', name: '华夏云游商旅信用卡', level: 'travel', brands: ['银联'] },
  { id: 'HXB-GLOBAL-VISA', bankCode: 'HXBBANK', name: '华夏海淘全币种卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'HXB-GLOBAL-MC', bankCode: 'HXBBANK', name: '华夏海淘全币种卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'HXB-CAR', bankCode: 'HXBBANK', name: '华夏畅行车主白金卡', level: 'car_owner', brands: ['银联'] },
  { id: 'HXB-COBRAND', bankCode: 'HXBBANK', name: '华夏瑞幸 / 萌宠主题联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'HXB-YOUTH', bankCode: 'HXBBANK', name: '华夏UP青年卡 / 时尚女性卡', level: 'youth', brands: ['银联'] },
  { id: 'HXB-STANDARD', bankCode: 'HXBBANK', name: '华夏个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'HXB-OFFICIAL', bankCode: 'HXBBANK', name: '华夏公务卡', level: 'official', brands: ['银联'] },

  // 12. 中国民生银行 CMBC
  { id: 'CMBC-CENTURION', bankCode: 'CMBC', name: '民生美国运通百夫长黑金 / 白金卡', level: 'diamond', brands: ['AMEX'], aliases: ['百夫长'] },
  { id: 'CMBC-ELITE', bankCode: 'CMBC', name: '民生精英白金卡 / 豪华白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'CMBC-AIRLINE', bankCode: 'CMBC', name: '民生东航 / 国航 / 厦航商旅联名卡', level: 'travel', brands: ['银联'] },
  { id: 'CMBC-GLOBAL-MC', bankCode: 'CMBC', name: '民生万事达全民GO跨境卡', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CMBC-GLOBAL-VISA', bankCode: 'CMBC', name: '民生Visa全球通跨境卡', level: 'overseas', brands: ['Visa'] },
  { id: 'CMBC-CAR', bankCode: 'CMBC', name: '民生车车信用卡（白金 / 金卡）', level: 'car_owner', brands: ['银联'] },
  { id: 'CMBC-SAMS', bankCode: 'CMBC', name: '民生山姆联名信用卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CMBC-YOUTH', bankCode: 'CMBC', name: '民生女人花 / IN年轻卡', level: 'youth', brands: ['银联'] },
  { id: 'CMBC-STANDARD', bankCode: 'CMBC', name: '民生个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'CMBC-OFFICIAL', bankCode: 'CMBC', name: '民生公务卡', level: 'official', brands: ['银联'] },

  // 13. 广发银行 CGB
  { id: 'CGB-DIAMOND', bankCode: 'CGB', name: '广发鼎极钻石卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'CGB-INFINITE', bankCode: 'CGB', name: '广发Visa无限卡', level: 'diamond', brands: ['Visa'] },
  { id: 'CGB-DINGJI', bankCode: 'CGB', name: '广发鼎极白金卡 / U选白金畅享版', level: 'platinum', brands: ['银联'] },
  { id: 'CGB-ZUNLV', bankCode: 'CGB', name: '广发尊旅白金 / 南航 / 东航联名卡', level: 'travel', brands: ['银联'] },
  { id: 'CGB-GLOBAL-VISA', bankCode: 'CGB', name: '广发Visa跨境多币种卡', level: 'overseas', brands: ['Visa'] },
  { id: 'CGB-GLOBAL-MC', bankCode: 'CGB', name: '广发万事达跨境多币种卡', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CGB-CAR', bankCode: 'CGB', name: '广发奕驾臻享白 / 车主精英白金卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CGB-HUAWEI', bankCode: 'CGB', name: '广发Huawei Card / 多利 / 有鱼潮卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CGB-YOUTH', bankCode: 'CGB', name: '广发真情女性卡 / 犀利年轻卡', level: 'youth', brands: ['银联'] },
  { id: 'CGB-STANDARD', bankCode: 'CGB', name: '广发个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'CGB-OFFICIAL', bankCode: 'CGB', name: '广发公务卡', level: 'official', brands: ['银联'] },

  // 14. 平安银行 PAB
  { id: 'PAB-CENTURION', bankCode: 'PAB', name: '平安美国运通百夫长白金卡', level: 'diamond', brands: ['AMEX'], aliases: ['百夫长', '平安百夫长'] },
  { id: 'PAB-YUEXIANG-AI', bankCode: 'PAB', name: '平安悦享白金卡（AI生活版 / 标准版）', level: 'platinum', brands: ['银联'] },
  { id: 'PAB-SAFARI', bankCode: 'PAB', name: '平安美国运通Safari白金卡', level: 'travel', brands: ['AMEX'] },
  { id: 'PAB-GLOBAL-VISA', bankCode: 'PAB', name: '平安Visa留学生 / 全币种卡', level: 'overseas', brands: ['Visa'] },
  { id: 'PAB-GLOBAL-MC', bankCode: 'PAB', name: '平安万事达全币种跨境卡', level: 'overseas', brands: ['Mastercard'] },
  { id: 'PAB-CAR', bankCode: 'PAB', name: '平安好车主信用卡（白金 / 金卡）', level: 'car_owner', brands: ['银联'] },
  { id: 'PAB-COBRAND', bankCode: 'PAB', name: '平安京喜 / 腾讯视频 / 携程联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'PAB-YOUTH', bankCode: 'PAB', name: '平安由你卡 / 萌宠主题卡', level: 'youth', brands: ['银联'] },
  { id: 'PAB-STANDARD', bankCode: 'PAB', name: '平安个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'PAB-OFFICIAL', bankCode: 'PAB', name: '平安公务卡', level: 'official', brands: ['银联'] },

  // 15. 兴业银行 CIB
  { id: 'CIB-DIAMOND', bankCode: 'CIB', name: '兴业私人银行 / 悠系列钻石卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'CIB-XINGYOU', bankCode: 'CIB', name: '兴业行悠白金卡 / 睿白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'CIB-AIRLINE', bankCode: 'CIB', name: '兴业东航 / 南航 / 厦航白金联名卡', level: 'travel', brands: ['银联'] },
  { id: 'CIB-GLOBAL-VISA', bankCode: 'CIB', name: '兴业寰宇人生跨境卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'CIB-GLOBAL-MC', bankCode: 'CIB', name: '兴业寰宇人生跨境卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CIB-CAR', bankCode: 'CIB', name: '兴业车友白金 / 车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CIB-COBRAND', bankCode: 'CIB', name: '兴业淘宝 / 京东 / 美团联名卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CIB-YOUTH', bankCode: 'CIB', name: '兴业活力人生 / 星座年轻卡', level: 'youth', brands: ['银联'] },
  { id: 'CIB-STANDARD', bankCode: 'CIB', name: '兴业银行个人信用卡主卡', level: 'standard', brands: ['银联'] },
  { id: 'CIB-OFFICIAL', bankCode: 'CIB', name: '兴业公务卡', level: 'official', brands: ['银联'] },

  // 16. 浙商银行 CZBANK
  { id: 'CZB-DIAMOND', bankCode: 'CZBANK', name: '浙商银联钻石卡 / 私人银行卡', level: 'diamond', brands: ['银联'] },
  { id: 'CZB-PLAT', bankCode: 'CZBANK', name: '浙商涌金白金卡 / 尊享白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'CZB-HONGLI', bankCode: 'CZBANK', name: '浙商红利信用卡', level: 'cobrand', brands: ['银联'], aliases: ['红利卡'] },
  { id: 'CZB-ZJ-TOURISM', bankCode: 'CZBANK', name: '诗画浙江文旅联名信用卡', level: 'travel', brands: ['银联'] },
  { id: 'CZB-GLOBAL-VISA', bankCode: 'CZBANK', name: '浙商跨境全币种信用卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'CZB-GLOBAL-MC', bankCode: 'CZBANK', name: '浙商跨境全币种信用卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'CZB-CAR', bankCode: 'CZBANK', name: '浙商车主惠信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'CZB-YOUTH', bankCode: 'CZBANK', name: '浙商青春主题 / 星座卡', level: 'youth', brands: ['银联'] },
  { id: 'CZB-STANDARD', bankCode: 'CZBANK', name: '浙商银行个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'CZB-OFFICIAL', bankCode: 'CZBANK', name: '浙商银行公务卡', level: 'official', brands: ['银联'] },

  // 17. 恒丰银行 HFBANK
  { id: 'HFB-PLAT', bankCode: 'HFBANK', name: '恒丰恒星白金卡 / 尊享白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'HFB-STAR-GOLD', bankCode: 'HFBANK', name: '恒丰恒星金卡', level: 'standard', brands: ['银联'] },
  { id: 'HFB-CAR', bankCode: 'HFBANK', name: '恒丰车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'HFB-COBRAND', bankCode: 'HFBANK', name: '恒丰京东 / 本地生活联名卡', level: 'cobrand', brands: ['银联'] },

  // 18. 渤海银行 BOHAIBANK
  { id: 'BH-PLAT', bankCode: 'BOHAIBANK', name: '渤海浩瀚白金卡 / 尊享白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'BH-STANDARD', bankCode: 'BOHAIBANK', name: '渤海银行个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'BH-CAR', bankCode: 'BOHAIBANK', name: '渤海车主分期信用卡', level: 'car_owner', brands: ['银联'] },

  // ======================== T2 浙江省法人银行（12 家，不含宁波） ========================
  { id: 'ZJRCU-PLAT', bankCode: 'ZJRCU', name: '丰收尊享白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'ZJRCU-FENGSHOU', bankCode: 'ZJRCU', name: '丰收标准信用卡（金卡 / 普卡）', level: 'standard', brands: ['银联'], aliases: ['丰收信用卡'] },
  { id: 'ZJRCU-CAR', bankCode: 'ZJRCU', name: '丰收车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'ZJRCU-COBRAND', bankCode: 'ZJRCU', name: '丰收文旅 / 县域惠民联名信用卡', level: 'cobrand', brands: ['银联'] },
  { id: 'ZJRCU-OFFICIAL', bankCode: 'ZJRCU', name: '丰收公务卡', level: 'official', brands: ['银联'] },

  { id: 'HZB-PLAT', bankCode: 'HZBANK', name: '杭州银行宝石山白金 / 尊享白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'HZB-CAR', bankCode: 'HZBANK', name: '杭州银行车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'HZB-AMEX', bankCode: 'HZBANK', name: '杭州银行美国运通联名卡', level: 'cobrand', brands: ['AMEX'] },
  { id: 'HZB-STANDARD', bankCode: 'HZBANK', name: '杭州银行个人标准普金信用卡', level: 'standard', brands: ['银联'] },
  { id: 'HZB-OFFICIAL', bankCode: 'HZBANK', name: '杭州银行公务卡', level: 'official', brands: ['银联'] },

  { id: 'WZB-PLAT', bankCode: 'WZBANK', name: '温州银行尊享白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'WZB-YUEKA', bankCode: 'WZBANK', name: '温州银行悦卡 / 心想卡 / 文创卡', level: 'cobrand', brands: ['银联'] },
  { id: 'WZB-STANDARD', bankCode: 'WZBANK', name: '温州银行标准普金信用卡', level: 'standard', brands: ['银联'] },

  { id: 'TZB-PLAT', bankCode: 'TZBANK', name: '台州银行白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'TZB-STANDARD', bankCode: 'TZBANK', name: '台州银行标准银联信用卡', level: 'standard', brands: ['银联'] },

  { id: 'TLB-PLAT', bankCode: 'ZJTLCB', name: '泰隆白金信用卡 / 小微商旅卡', level: 'platinum', brands: ['银联'] },
  { id: 'TLB-CAR', bankCode: 'ZJTLCB', name: '泰隆车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'TLB-STANDARD', bankCode: 'ZJTLCB', name: '泰隆个人标准信用卡', level: 'standard', brands: ['银联'] },

  { id: 'MTB-PLAT', bankCode: 'ZJMTCB', name: '民泰“泰炫了”白金卡', level: 'platinum', brands: ['银联'] },
  { id: 'MTB-COBRAND', bankCode: 'ZJMTCB', name: '民泰“泰惊喜 / 泰漂亮”主题金卡', level: 'cobrand', brands: ['银联'] },
  { id: 'MTB-STANDARD', bankCode: 'ZJMTCB', name: '民泰个人标准信用卡', level: 'standard', brands: ['银联'] },

  { id: 'CZCB-PLAT', bankCode: 'CZCB', name: '稠州白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'CZCB-XIAOC', bankCode: 'CZCB', name: '稠行小C卡 / 稠州红卡', level: 'cobrand', brands: ['银联'] },
  { id: 'CZCB-STANDARD', bankCode: 'CZCB', name: '稠州个人标准金卡', level: 'standard', brands: ['银联'] },

  { id: 'SXB-PLAT', bankCode: 'SXBANK', name: '绍兴银行兰亭白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'SXB-STANDARD', bankCode: 'SXBANK', name: '绍兴银行标准银联信用卡', level: 'standard', brands: ['银联'] },

  { id: 'JHB-PLAT', bankCode: 'JHBANK', name: '金华银行双龙白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'JHB-STANDARD', bankCode: 'JHBANK', name: '金华银行双龙标准信用卡', level: 'standard', brands: ['银联'] },
  { id: 'JHB-OFFICIAL', bankCode: 'JHBANK', name: '金华银行双龙公务卡', level: 'official', brands: ['银联'] },

  { id: 'HUB-PLAT', bankCode: 'HUBANK', name: '湖州银行白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'HUB-STANDARD', bankCode: 'HUBANK', name: '湖州银行标准银联信用卡', level: 'standard', brands: ['银联'] },

  { id: 'JXB-PLAT', bankCode: 'JXBANK', name: '嘉兴银行白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'JXB-STANDARD', bankCode: 'JXBANK', name: '嘉兴银行标准银联信用卡', level: 'standard', brands: ['银联'] },

  { id: 'HZRCB-PLAT', bankCode: 'HZRCB', name: '杭州联合丰收白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'HZRCB-STANDARD', bankCode: 'HZRCB', name: '杭州联合银行丰收标准信用卡', level: 'standard', brands: ['银联'] },

  // ======================== T3 重点城商 / 宁波 / 外资行 ========================
  { id: 'BJB-PLAT-MC', bankCode: 'BJBANK', name: '北京银行万事达标准白金卡', level: 'platinum', brands: ['Mastercard'] },
  { id: 'BJB-PLAT-UP', bankCode: 'BJBANK', name: '北京银行京彩白金卡（银联）', level: 'platinum', brands: ['银联'] },
  { id: 'BJB-CAR', bankCode: 'BJBANK', name: '北京银行乐驾车主信用卡', level: 'car_owner', brands: ['银联'] },
  { id: 'BJB-STANDARD', bankCode: 'BJBANK', name: '北京银行银联标准普金卡', level: 'standard', brands: ['银联'] },

  { id: 'SHB-PLAT', bankCode: 'SHBANK', name: '上海银行外滩钻 / 标准白金卡（银联）', level: 'platinum', brands: ['银联'] },
  { id: 'SHB-TOUR', bankCode: 'SHBANK', name: '上海旅游节乐享主题信用卡', level: 'cobrand', brands: ['银联'] },
  { id: 'SHB-GLOBAL', bankCode: 'SHBANK', name: '上海银行Visa境外返现信用卡', level: 'overseas', brands: ['Visa'] },
  { id: 'SHB-STANDARD', bankCode: 'SHBANK', name: '上海银行个人标准普金卡', level: 'standard', brands: ['银联'] },

  { id: 'JSB-PLAT', bankCode: 'JSBANK', name: '江苏银行美团 / 聚宝白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'JSB-GLOBAL', bankCode: 'JSBANK', name: '江苏银行62银联跨境信用卡', level: 'overseas', brands: ['银联'] },
  { id: 'JSB-STANDARD', bankCode: 'JSBANK', name: '江苏银行个人标准信用卡', level: 'standard', brands: ['银联'] },

  { id: 'NJB-PLAT', bankCode: 'NJBANK', name: '南京银行鑫梦享白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'NJB-STANDARD', bankCode: 'NJBANK', name: '南京银行鑫梦享标准卡', level: 'standard', brands: ['银联'] },

  { id: 'NBCB-CENTURION', bankCode: 'NBCB', name: '宁波银行美国运通百夫长白金卡', level: 'diamond', brands: ['AMEX'], aliases: ['百夫长'] },
  { id: 'NBCB-ELITE', bankCode: 'NBCB', name: '宁波银行菁英白金卡（银联）', level: 'platinum', brands: ['银联'] },
  { id: 'NBCB-AMEX-RED', bankCode: 'NBCB', name: '宁波银行美国运通耀红卡', level: 'cobrand', brands: ['AMEX'] },
  { id: 'NBCB-YUELAN-VISA', bankCode: 'NBCB', name: '宁波银行悦蓝信用卡（Visa）', level: 'overseas', brands: ['Visa'] },
  { id: 'NBCB-ROSE-MC', bankCode: 'NBCB', name: '宁波银行玫瑰金信用卡（万事达）', level: 'overseas', brands: ['Mastercard'] },
  { id: 'NBCB-STANDARD', bankCode: 'NBCB', name: '宁波银行个人标准普金信用卡', level: 'standard', brands: ['银联'] },

  { id: 'NBTSB-PLAT', bankCode: 'NBTSB', name: '宁波通商银行白金信用卡', level: 'platinum', brands: ['银联'] },
  { id: 'NBTSB-STANDARD', bankCode: 'NBTSB', name: '宁波通商银行标准银联卡', level: 'standard', brands: ['银联'] },

  { id: 'HSBC-PREMIER-UP', bankCode: 'HSBC_CN', name: '汇丰中国卓越理财旅行信用卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'HSBC-PREMIER-MC', bankCode: 'HSBC_CN', name: '汇丰中国卓越理财旅行信用卡（万事达）', level: 'diamond', brands: ['Mastercard'] },
  { id: 'HSBC-TAOPIAOP', bankCode: 'HSBC_CN', name: '汇丰中国淘票票联名信用卡', level: 'cobrand', brands: ['银联'] },
  { id: 'HSBC-STANDARD', bankCode: 'HSBC_CN', name: '汇丰中国生活信用卡', level: 'standard', brands: ['银联'] },

  { id: 'SCB-PREMIER', bankCode: 'SCB_CN', name: '渣打臻程白金 / 优先理财钻石卡（银联）', level: 'diamond', brands: ['银联'] },
  { id: 'SCB-VISA-PLAT', bankCode: 'SCB_CN', name: '渣打臻程Visa白金卡', level: 'overseas', brands: ['Visa'] },
  { id: 'SCB-TRAVEL', bankCode: 'SCB_CN', name: '渣打东航 / 携程商旅联名卡', level: 'travel', brands: ['银联'] },
  { id: 'SCB-STANDARD', bankCode: 'SCB_CN', name: '渣打真逸标准信用卡', level: 'standard', brands: ['银联'] },
];
