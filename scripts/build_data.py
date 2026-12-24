#!/usr/bin/env python3
"""Build static JSON datasets from CSV sources in data/activities/*.csv.

Pipeline:
1. Ensure data/activities/*.csv exists (generate realistic mock seed CSV if empty)
2. Parse and validate each record with Pydantic
3. Deduplicate on (issuer_code, normalize(title), start_date, end_date)
4. Derive status and benefit_score consistently with frontend lib/
5. Write public/data/{manifest.json, index.json, banks.json, dict.json, activities/*.json}
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
import re
import shutil
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ACTIVITIES_CSV_DIR = DATA_DIR / "activities"
PUBLIC_DATA_DIR = ROOT / "public" / "data"
PUBLIC_ACTS_DIR = PUBLIC_DATA_DIR / "activities"

TZ_CN = timezone(timedelta(hours=8))

IssuerTier = Literal["T1", "T2", "T3", "T4"]
AreaScope = Literal["national", "province", "city", "branch", "online"]
ActivityStatus = Literal["upcoming", "active", "ending_soon", "ended"]
BenefitType = Literal["cashback", "discount", "points", "gift", "fee_waiver", "service"]


class BenefitModel(BaseModel):
    type: BenefitType
    cashback_rate: Optional[float] = None
    discount_rate: Optional[float] = None
    cap_amount: Optional[float] = None
    cap_period: Optional[Literal["per_txn", "per_month", "per_year"]] = None
    threshold_amount: Optional[float] = None
    points_multiplier: Optional[float] = None
    installment_fee_rate: Optional[float] = None
    gift_value_est: Optional[float] = None
    benefit_score: Optional[int] = Field(default=None, ge=0, le=100)


class ActivitySourceModel(BaseModel):
    name: str
    url: str
    published_at: str
    snapshot_path: Optional[str] = None
    is_primary: bool = True


class ConfidenceModel(BaseModel):
    level: Literal["A", "B", "C"]
    verified: bool
    verified_at: Optional[str] = None


class ActivityModel(BaseModel):
    id: str
    issuer_code: str
    issuer_name: str
    issuer_tier: IssuerTier
    title: str
    title_raw: Optional[str] = None
    activity_types: list[str] = Field(min_length=1)
    card_products: list[str] = Field(default_factory=list)
    card_brands: list[str] = Field(default_factory=list)
    target_audience: list[str] = Field(default_factory=list)
    area_scope: AreaScope
    area_codes: list[str] = Field(default_factory=list)
    exclude_area_codes: list[str] = Field(default_factory=list)
    start_date: str
    end_date: str
    is_long_term: bool = False
    status: ActivityStatus
    summary: str
    benefit: BenefitModel
    threshold: Optional[dict[str, Any]] = None
    participate_steps: list[str] = Field(default_factory=list)
    limit_note: Optional[str] = None
    channel: list[str] = Field(min_length=1)
    sources: list[ActivitySourceModel] = Field(min_length=1)
    confidence: ConfidenceModel
    tags: list[str] = Field(default_factory=list)
    raw_text: Optional[str] = None
    created_at: str
    updated_at: str
    version: int = Field(ge=1)

    @field_validator("start_date", "end_date")
    @classmethod
    def validate_iso_date(cls, v: str) -> str:
        date.fromisoformat(v)
        return v


def normalize_title(title: str) -> str:
    cleaned = re.sub(r"[\s\-—·•!！?？【】\[\]()（）]", "", title)
    for noise in ("限时", "火爆", "重磅", "独家", "示例：", "示例:"):
        cleaned = cleaned.replace(noise, "")
    return cleaned.lower()


def derive_status(start_str: str, end_str: str, today: date) -> ActivityStatus:
    start = date.fromisoformat(start_str)
    end = date.fromisoformat(end_str)
    if start > today:
        return "upcoming"
    if end < today:
        return "ended"
    if (end - today).days <= 7:
        return "ending_soon"
    return "active"


def calc_benefit_score(
    benefit: BenefitModel,
    area_scope: AreaScope,
    start_str: str,
    end_str: str,
    is_long_term: bool,
    card_products: list[str],
    threshold: Optional[dict[str, Any]] = None,
) -> Optional[int]:
    has_numeric = any(
        v is not None
        for v in (
            benefit.cashback_rate,
            benefit.discount_rate,
            benefit.cap_amount,
            benefit.points_multiplier,
            benefit.installment_fee_rate,
            benefit.gift_value_est,
        )
    )
    if benefit.type in ("service", "gift") and not has_numeric:
        return None
    if benefit.type == "service" and benefit.cashback_rate is None and benefit.discount_rate is None and benefit.cap_amount is None:
        return None

    # 1. Direct benefit (0-45)
    direct = 0.0
    if benefit.cashback_rate is not None:
        direct = min(45.0, max(0.0, (benefit.cashback_rate / 10.0) * 45.0))
    elif benefit.discount_rate is not None:
        save_pct = (1.0 - benefit.discount_rate) * 100.0
        direct = min(45.0, max(0.0, (save_pct / 10.0) * 45.0))
    elif benefit.points_multiplier is not None:
        # 2x -> 12, 5x -> 28, 10x -> 40
        direct = min(45.0, max(0.0, benefit.points_multiplier * 4.5))
    elif benefit.installment_fee_rate is not None:
        # Lower monthly fee rate => higher score
        direct = min(45.0, max(10.0, 42.0 - benefit.installment_fee_rate * 4000.0))
    elif benefit.gift_value_est is not None:
        direct = min(45.0, max(10.0, (benefit.gift_value_est / 500.0) * 45.0))

    # 2. Cap amount (0-20)
    cap_val = benefit.cap_amount if benefit.cap_amount is not None else benefit.gift_value_est
    cap_score = 0.0
    if cap_val is not None and cap_val > 0:
        cap_score = min(20.0, 20.0 * math.log10(1.0 + cap_val / 10.0) / math.log10(101.0))

    # 3. Threshold difficulty (5-15)
    min_spend = benefit.threshold_amount
    if min_spend is None and threshold and isinstance(threshold.get("min_spend"), (int, float)):
        min_spend = float(threshold["min_spend"])
    needs_asset_or_vip = any(
        k in "".join(card_products) for k in ("钻石", "无限", "黑金", "私行", "经典白")
    ) or bool(threshold and threshold.get("asset_req"))
    if needs_asset_or_vip:
        threshold_score = 5.0
    elif min_spend is None or min_spend <= 0:
        threshold_score = 15.0
    elif min_spend < 100:
        threshold_score = 13.0
    elif min_spend < 500:
        threshold_score = 12.0
    elif min_spend < 1000:
        threshold_score = 9.0
    else:
        threshold_score = 8.0

    # 4. Area coverage (2-10)
    scope_map = {
        "national": 10.0,
        "province": 6.0,
        "online": 6.0,
        "city": 4.0,
        "branch": 2.0,
    }
    area_score = scope_map[area_scope]

    # 5. Duration (2-10)
    start = date.fromisoformat(start_str)
    end = date.fromisoformat(end_str)
    days = 365 if is_long_term else max(1, (end - start).days + 1)
    if days >= 365:
        duration_score = 10.0
    elif days >= 90:
        duration_score = 7.0
    elif days >= 30:
        duration_score = 5.0
    else:
        duration_score = 2.0

    total = round(direct + cap_score + threshold_score + area_score + duration_score)
    return max(0, min(100, int(total)))


CSV_COLUMNS = [
    "id",
    "issuer_code",
    "title",
    "title_raw",
    "activity_types",
    "card_products",
    "card_brands",
    "target_audience",
    "area_scope",
    "area_codes",
    "exclude_area_codes",
    "start_date",
    "end_date",
    "is_long_term",
    "summary",
    "benefit_type",
    "cashback_rate",
    "discount_rate",
    "cap_amount",
    "cap_period",
    "threshold_amount",
    "points_multiplier",
    "installment_fee_rate",
    "gift_value_est",
    "threshold_json",
    "participate_steps",
    "limit_note",
    "channel",
    "source_name",
    "source_url",
    "source_published_at",
    "confidence_level",
    "verified",
    "verified_at",
    "tags",
    "raw_text",
    "created_at",
    "updated_at",
    "version",
]


def generate_seed_csv(target_csv: Path, today: date) -> None:
    """Generate 54 structured mock seed activities covering T1, T2, T3 and all boundary cases."""
    target_csv.parent.mkdir(parents=True, exist_ok=True)

    def d(offset_days: int) -> str:
        return (today + timedelta(days=offset_days)).isoformat()

    def dt(offset_days: int, hour: int = 10) -> str:
        day = today + timedelta(days=offset_days)
        return datetime(day.year, day.month, day.day, hour, 0, 0, tzinfo=TZ_CN).isoformat()

    # Tuple spec helper -> dict matching CSV_COLUMNS
    rows: list[dict[str, Any]] = []

    def add(
        aid: str,
        code: str,
        title: str,
        types: list[str],
        scope: str,
        areas: list[str],
        start_off: int,
        end_off: int,
        summary: str,
        btype: str,
        *,
        exclude: Optional[list[str]] = None,
        long_term: bool = False,
        cards: Optional[list[str]] = None,
        brands: Optional[list[str]] = None,
        audience: Optional[list[str]] = None,
        cashback: Optional[float] = None,
        discount: Optional[float] = None,
        cap: Optional[float] = None,
        cap_period: Optional[str] = None,
        threshold_amt: Optional[float] = None,
        points_mult: Optional[float] = None,
        fee_rate: Optional[float] = None,
        gift_val: Optional[float] = None,
        threshold_obj: Optional[dict[str, Any]] = None,
        steps: Optional[list[str]] = None,
        limit_note: str = "每户每月限参与1次，名额有限，以银行官方公告为准",
        channels: Optional[list[str]] = None,
        src_name: str = "信用卡官网",
        src_url: Optional[str] = None,
        conf_level: str = "A",
        verified: bool = True,
        tags: Optional[list[str]] = None,
        created_off: int = -12,
        updated_off: int = -2,
        version: int = 1,
        raw_text: Optional[str] = None,
    ) -> None:
        end_str = "2099-12-31" if long_term else d(end_off)
        start_str = d(start_off)
        rows.append(
            {
                "id": aid,
                "issuer_code": code,
                "title": f"示例：{title}",
                "title_raw": f"【示例公告】{title}活动细则",
                "activity_types": "|".join(types),
                "card_products": "|".join(cards or ["全币种/标准信用卡"]),
                "card_brands": "|".join(brands or ["银联"]),
                "target_audience": "|".join(audience or ["存量"]),
                "area_scope": scope,
                "area_codes": "|".join(areas),
                "exclude_area_codes": "|".join(exclude or []),
                "start_date": start_str,
                "end_date": end_str,
                "is_long_term": "true" if long_term else "false",
                "summary": summary,
                "benefit_type": btype,
                "cashback_rate": "" if cashback is None else cashback,
                "discount_rate": "" if discount is None else discount,
                "cap_amount": "" if cap is None else cap,
                "cap_period": cap_period or "",
                "threshold_amount": "" if threshold_amt is None else threshold_amt,
                "points_multiplier": "" if points_mult is None else points_mult,
                "installment_fee_rate": "" if fee_rate is None else fee_rate,
                "gift_value_est": "" if gift_val is None else gift_val,
                "threshold_json": json.dumps(threshold_obj, ensure_ascii=False) if threshold_obj else "",
                "participate_steps": "|".join(
                    steps or ["登录发卡行官方 App 活动专区报名", "使用指定信用卡完成达标消费", "达标后按规则自动入账或领取权益"]
                ),
                "limit_note": limit_note,
                "channel": "|".join(channels or ["official_site", "app"]),
                "source_name": src_name,
                "source_url": src_url or f"https://example.com/credit-card-demo/{aid.lower()}",
                "source_published_at": start_str,
                "confidence_level": conf_level,
                "verified": "true" if verified else "false",
                "verified_at": d(updated_off) if verified else "",
                "tags": "|".join(tags or []),
                "raw_text": raw_text
                or f"[结构示例摘录，非真实银行公告] 活动编号 {aid}：{summary}。活动周期 {start_str} 至 {end_str}。{limit_note}",
                "created_at": dt(created_off, 10),
                "updated_at": dt(updated_off, 15),
                "version": version,
            }
        )

    # ===== 1. T1 National Core Activities (covering 18 T1 banks) =====
    add("ICBC-2026-001", "ICBC", "爱购消费返现季", ["cashback", "online"], "national", [], -45, 45,
        "线上指定支付渠道单笔满200元享6%返现，月封顶120元", "cashback",
        cashback=6, cap=120, cap_period="per_month", threshold_amt=200,
        brands=["银联", "Visa"], tags=["返现", "线上支付"], created_off=-3, updated_off=-1, version=2)

    add("ICBC-2026-002", "ICBC", "商旅白金机场贵宾厅礼遇", ["lounge", "travel"], "national", [], -180, 180,
        "白金卡持卡人享全年不限次境内机场自营贵宾厅权益", "service",
        long_term=True, cards=["白金卡", "环球旅行白金"], brands=["银联", "Mastercard"], audience=["高端", "商旅"],
        tags=["贵宾厅", "非数值权益"], created_off=-150, updated_off=-4)

    add("ABC-2026-001", "ABC", "农行月月返现达标礼", ["cashback", "supermarket"], "national", [], -20, 60,
        "当月累计消费满3000元享3%返现，单月最高返150元", "cashback",
        cashback=3, cap=150, cap_period="per_month", threshold_amt=3000,
        tags=["返现", "商超"], created_off=-5, updated_off=-1)

    add("ABC-2026-002", "ABC", "账单分期手续费5折", ["installment", "bill"], "national", [], -15, 5,
        "办理6期及以上账单分期享分期费率5折优惠，折后月费率0.3%", "fee_waiver",
        fee_rate=0.003, cap=300, cap_period="per_year", threshold_amt=1000,
        tags=["分期", "即将结束"], created_off=-14, updated_off=-2)

    add("BOC-2026-001", "BOC", "境外消费笔笔返现10%", ["cashback", "overseas"], "national", [], -90, 90,
        "境外线下及指定海淘商户消费享10%返现，单月封顶600元", "cashback",
        cashback=10, cap=600, cap_period="per_month", threshold_amt=500,
        brands=["Visa", "Mastercard", "JCB"], audience=["跨境", "商旅"],
        tags=["境外", "高返现"], created_off=-85, updated_off=-3, version=3)

    add("BOC-2026-002", "BOC", "冬日观影立减20元", ["threshold_reduction", "entertainment"], "national", [], -25, 4,
        "每周五至周日通过指定影票平台购票满50元立减20元", "discount",
        discount=0.6, cap=20, cap_period="per_txn", threshold_amt=50,
        tags=["观影", "周末"], created_off=-20, updated_off=-1)

    add("CCB-2026-001", "CCB", "龙卡消费5倍积分计划", ["points_multiplier", "online"], "national", [], -60, 120,
        "报名后当月微信与支付宝消费享5倍综合积分，月封顶5万分", "points",
        points_mult=5, cap=100, cap_period="per_month", threshold_amt=0,
        tags=["多倍积分"], created_off=-50, updated_off=-2)

    add("CCB-2026-002", "CCB", "龙卡汽车卡加油满200减30", ["threshold_reduction", "fuel"], "national", [], -30, 60,
        "指定加油与充电平台单笔消费满200元立减30元，月限2次", "discount",
        discount=0.85, cap=60, cap_period="per_month", threshold_amt=200,
        cards=["龙卡汽车卡"], audience=["车主"], tags=["加油", "车主"], created_off=-28, updated_off=-2)

    add("BANKCOMM-2026-001", "BANKCOMM", "最红星期五超市加油5%立减", ["threshold_reduction", "supermarket", "fuel"], "national", [], -100, 100,
        "达标客户每周五在合作商超与加油站消费享5%立减，月封顶100元", "cashback",
        cashback=5, cap=100, cap_period="per_month", threshold_amt=100,
        tags=["周五", "商超", "加油"], created_off=-90, updated_off=-1, version=2)

    add("BANKCOMM-2026-002", "BANKCOMM", "新户首刷满168元领200元刷卡金", ["new_card", "first_spend"], "national", [], 5, 95,
        "核卡45天内单笔消费满168元即可领取200元通用刷卡金", "gift",
        gift_val=200, cap=200, cap_period="per_year", threshold_amt=168,
        audience=["新户"], tags=["新户礼", "即将开始"], created_off=-2, updated_off=-1)

    add("PSBC-2026-001", "PSBC", "悦享周末商超满100减20", ["threshold_reduction", "supermarket"], "national", [], -40, 3,
        "每周六日在指定商超使用云闪付绑定邮储信用卡满100减20元", "discount",
        discount=0.8, cap=40, cap_period="per_month", threshold_amt=100,
        channels=["app", "unionpay"], tags=["周末", "商超"], created_off=-35, updated_off=-2)

    add("CMB-2026-001", "CMB", "周三5折餐饮饭票", ["threshold_reduction", "dining"], "national", [], -150, 210,
        "每周三指定餐饮商户5折代金券，单笔最高优惠50元", "discount",
        discount=0.5, cap=50, cap_period="per_txn", threshold_amt=100,
        long_term=True, brands=["银联", "Visa", "Mastercard"],
        channels=["app", "wechat"], tags=["周三", "餐饮"], created_off=-140, updated_off=-1, version=4)

    add("CMB-2026-002", "CMB", "掌上生活积分兑咖啡盲盒", ["points_exchange", "dining"], "national", [], -10, 50,
        "999积分起兑合作连锁咖啡饮品券，每人每周限兑2张", "points",
        points_mult=2, cap=30, cap_period="per_month", threshold_amt=0,
        channels=["app"], conf_level="B", verified=False, tags=["积分兑换", "餐饮"], created_off=-6, updated_off=-3)

    add("CMB-2026-003", "CMB", "高端白金体检与口腔护理礼遇", ["health", "other_benefit"], "national", [], -120, 240,
        "经典白金卡及以上持卡人享年度免费全面体检1次及洁牙服务", "service",
        cards=["经典白", "钻石卡", "无限卡"], audience=["高端"],
        tags=["医疗体检", "非数值权益"], created_off=-110, updated_off=-5)

    add("SPDB-2026-001", "SPDB", "超6红包消费天天抽", ["lottery", "online"], "national", [], -30, 35,
        "每日首笔快捷支付满16元获抽奖资格，最高得66元刷卡金", "gift",
        gift_val=66, cap=66, cap_period="per_month", threshold_amt=16,
        tags=["抽奖", "日常消费"], created_off=-25, updated_off=-2)

    add("CITICB-2026-001", "CITICB", "9分享兑与9元享看", ["merchant", "entertainment"], "national", [], -80, 100,
        "月消费达标获权益点，9元购影票或兑换餐饮茶饮代金券", "discount",
        discount=0.7, cap=60, cap_period="per_month", threshold_amt=299,
        tags=["商户优惠", "观影"], created_off=-70, updated_off=-2)

    add("CEBBANK-2026-001", "CEBBANK", "阳光惠生活地铁1分钱乘车", ["threshold_reduction", "transport"], "national", [], -55, 65,
        "绑定云闪付乘车码享每日1笔最高立减2元出行优惠", "discount",
        discount=0.5, cap=40, cap_period="per_month", threshold_amt=2,
        channels=["app", "unionpay"], tags=["出行", "地铁"], created_off=-50, updated_off=-3)

    add("HXBBANK-2026-001", "HXBBANK", "华夏周二满88减15元", ["threshold_reduction", "dining"], "national", [], -22, 48,
        "每周二指定口碑商圈餐饮消费满88元立减15元", "discount",
        discount=0.83, cap=30, cap_period="per_month", threshold_amt=88,
        conf_level="B", verified=False, tags=["周二", "餐饮"], created_off=-20, updated_off=-16)

    add("CMBC-2026-001", "CMBC", "全民生活百城千店满100减25", ["merchant", "dining"], "national", [], -70, 50,
        "全国重点商圈合作餐饮与烘焙商户满100元立减25元", "discount",
        discount=0.75, cap=50, cap_period="per_month", threshold_amt=100,
        tags=["商圈", "餐饮"], created_off=-60, updated_off=-2)

    add("CGB-2026-001", "CGB", "发现精彩新户首刷享300元立减金", ["new_card", "first_spend"], "national", [], -15, 75,
        "新户发卡30天内累计消费满3笔每笔满99元赠300元立减金", "gift",
        gift_val=300, cap=300, cap_period="per_year", threshold_amt=297,
        audience=["新户"], tags=["新户礼"], created_off=-4, updated_off=-1)

    add("PAB-2026-001", "PAB", "平安好车主加油88折返现", ["cashback", "fuel"], "national", [], -120, 150,
        "达标车主卡持卡人指定加油充电消费享12%返现，月封顶100元", "cashback",
        cashback=12, cap=100, cap_period="per_month", threshold_amt=200,
        cards=["平安好车主白金卡"], audience=["车主"], tags=["加油", "高返现"], created_off=-115, updated_off=-1)

    add("CIB-2026-001", "CIB", "兴业行悠白酒店接送机权益", ["travel", "lounge"], "national", [], -200, 165,
        "行悠白金卡持卡人每年享4次境内机场免费接送机及2晚合作酒店礼遇", "service",
        long_term=True, cards=["行悠白金卡"], audience=["高端", "商旅"],
        tags=["商旅", "接送机", "非数值权益"], created_off=-190, updated_off=-3)

    add("CZBANK-2026-001", "CZBANK", "红利卡全国线上消费2%返现", ["cashback", "online"], "national", [], -40, 80,
        "浙商红利卡指定线上快捷支付享2%返现，单月封顶100元", "cashback",
        cashback=2, cap=100, cap_period="per_month", threshold_amt=0,
        cards=["红利信用卡"], tags=["返现", "浙商"], created_off=-35, updated_off=-1)

    add("HFBANK-2026-001", "HFBANK", "恒丰推荐好友办卡双人礼", ["referral", "new_card"], "national", [], -18, 42,
        "每成功推荐1位新户激活首刷，推荐人享120元商城券，无上限", "gift",
        gift_val=120, cap=600, cap_period="per_year", threshold_amt=100,
        audience=["存量", "新户"], conf_level="B", verified=False, tags=["推荐办卡"], created_off=-15, updated_off=-4)

    add("BOHAIBANK-2026-001", "BOHAIBANK", "渤海信用卡生日月3倍积分", ["points_multiplier", "festival"], "national", [], -90, 270,
        "持卡人生日当月计积分消费享3倍积分奖励，最高赠3万分", "points",
        points_mult=3, cap=60, cap_period="per_year", threshold_amt=0,
        tags=["生日月", "多倍积分"], created_off=-80, updated_off=-6)

    # ===== 2. Zhejiang Province & Non-Ningbo Cities Activities (T1 branches + T2 local banks) =====
    add("CZBANK-2026-002", "CZBANK", "浙江地区餐饮商超满100减30", ["threshold_reduction", "dining"], "province", ["330000"], -25, 35,
        "浙江省内指定商圈餐饮与商超消费满100元立减30元（全省口径）", "discount",
        discount=0.7, cap=60, cap_period="per_month", threshold_amt=100,
        channels=["app", "wechat", "offline"], tags=["浙江专属", "餐饮"], created_off=-3, updated_off=-1)

    add("ZJRCU-2026-001", "ZJRCU", "丰收信用卡新户首刷满50送88元立减金", ["new_card", "first_spend"], "province", ["330000"], -50, 90,
        "浙江农商体系丰收信用卡新户首刷满50元即赠88元微信立减金", "gift",
        gift_val=88, cap=88, cap_period="per_year", threshold_amt=50,
        cards=["丰收信用卡"], audience=["新户"], channels=["app", "wechat", "offline"],
        tags=["浙江专属", "丰收卡", "新户礼"], created_off=-40, updated_off=-1)

    add("ZJRCU-2026-002", "ZJRCU", "丰收驿站县域商超满60减15", ["threshold_reduction", "supermarket"], "province", ["330000"], -35, 6,
        "浙江省辖内合作县域商超使用丰收互联扫码满60元立减15元", "discount",
        discount=0.75, cap=45, cap_period="per_month", threshold_amt=60,
        channels=["app", "offline"], tags=["浙江专属", "商超", "即将结束"], created_off=-30, updated_off=-2)

    add("HZBANK-2026-001", "HZBANK", "杭州热门商圈周四餐饮5折", ["threshold_reduction", "dining"], "city", ["330100"], -45, 75,
        "杭州市湖滨、武林、滨江指定餐饮门店周四消费5折，封顶50元", "discount",
        discount=0.5, cap=50, cap_period="per_txn", threshold_amt=100,
        channels=["app", "wechat"], tags=["杭州专属", "餐饮", "周四"], created_off=-4, updated_off=-1, version=2)

    add("HZBANK-2026-002", "HZBANK", "宝石山卡杭州地铁公交随机立减", ["threshold_reduction", "transport"], "city", ["330100"], -60, 120,
        "杭州公交地铁刷卡或扫码享最高立减1.99元，每日限2次", "discount",
        discount=0.6, cap=50, cap_period="per_month", threshold_amt=2,
        cards=["宝石山信用卡"], channels=["app", "unionpay"], tags=["杭州专属", "出行"], created_off=-55, updated_off=-2)

    add("HZRCB-2026-001", "HZRCB", "杭州联合丰收卡本地农贸商超满50减10", ["merchant", "supermarket"], "city", ["330100"], -20, 40,
        "杭州市合作社区商超与农贸市场扫码满50元立减10元", "discount",
        discount=0.8, cap=40, cap_period="per_month", threshold_amt=50,
        channels=["app", "offline"], tags=["杭州专属", "商超"], created_off=-18, updated_off=-2)

    add("WZBANK-2026-001", "WZBANK", "温州消费返现季最高返5%", ["cashback", "merchant"], "city", ["330300"], 4, 65,
        "温州地区合作百货及餐饮消费享5%返现，单月封顶100元", "cashback",
        cashback=5, cap=100, cap_period="per_month", threshold_amt=100,
        channels=["app", "wechat"], tags=["温州专属", "返现", "即将开始"], created_off=-2, updated_off=-1)

    add("TZBANK-2026-001", "TZBANK", "台州本地商户周末满100减20", ["threshold_reduction", "merchant"], "city", ["331000"], -30, 5,
        "台州椒江、黄岩、路桥合作商户周末消费满100元立减20元", "discount",
        discount=0.8, cap=40, cap_period="per_month", threshold_amt=100,
        channels=["app", "offline"], tags=["台州专属", "即将结束"], created_off=-25, updated_off=-2)

    add("ZJTLCB-2026-001", "ZJTLCB", "泰隆信用卡分期费率6折优惠", ["installment", "bill"], "province", ["330000"], -40, 80,
        "浙江省内泰隆信用卡客户办理账单分期享手续费6折，月费率0.36%", "fee_waiver",
        fee_rate=0.0036, cap=240, cap_period="per_year", threshold_amt=500,
        channels=["app", "official_site"], tags=["浙江专属", "分期"], created_off=-35, updated_off=-3)

    add("ZJMTCB-2026-001", "ZJMTCB", "民泰小微车主加油满200减25", ["threshold_reduction", "fuel"], "city", ["331000", "330100"], -25, 65,
        "台州与杭州合作加油站刷民泰信用卡满200元立减25元", "discount",
        discount=0.875, cap=50, cap_period="per_month", threshold_amt=200,
        audience=["车主"], channels=["app", "offline"], tags=["台州", "杭州", "加油"], created_off=-22, updated_off=-2)

    add("CZCB-2026-001", "CZCB", "义乌金华商贸城采购双倍积分", ["points_multiplier", "merchant"], "city", ["330700"], -50, 70,
        "金华及义乌合作商贸商户刷稠州信用卡享2倍积分加赠", "points",
        points_mult=2, cap=80, cap_period="per_month", threshold_amt=500,
        channels=["app", "offline"], tags=["金华专属", "多倍积分"], created_off=-45, updated_off=-4)

    add("SXBANK-2026-001", "SXBANK", "兰亭卡绍兴文旅景区门票5折", ["merchant", "travel"], "city", ["330600"], -35, 85,
        "持绍兴银行信用卡购绍兴合作景区门票享5折，单笔封顶40元", "discount",
        discount=0.5, cap=40, cap_period="per_txn", threshold_amt=40,
        channels=["app", "wechat"], tags=["绍兴专属", "文旅"], created_off=-30, updated_off=-2)

    add("JHBANK-2026-001", "JHBANK", "金华银行超市周末满80减16", ["threshold_reduction", "supermarket"], "city", ["330700"], -18, 45,
        "金华市区合作连锁超市周六日满80元立减16元", "discount",
        discount=0.8, cap=32, cap_period="per_month", threshold_amt=80,
        channels=["app", "offline"], tags=["金华专属", "商超"], created_off=-15, updated_off=-3)

    add("HUBANK-2026-001", "HUBANK", "湖州绿色出行新能源充电8折", ["threshold_reduction", "fuel"], "city", ["330500"], -28, 62,
        "湖州市指定新能源充电桩使用湖州银行信用卡支付享8折，月封顶30元", "discount",
        discount=0.8, cap=30, cap_period="per_month", threshold_amt=20,
        audience=["车主"], channels=["app", "wechat"], tags=["湖州专属", "充电"], created_off=-25, updated_off=-2)

    add("JXBANK-2026-001", "JXBANK", "嘉兴南湖商圈餐饮满100减20", ["threshold_reduction", "dining"], "city", ["330400"], -30, 55,
        "嘉兴合作餐饮商户每周五六满100元立减20元", "discount",
        discount=0.8, cap=40, cap_period="per_month", threshold_amt=100,
        channels=["app", "offline"], tags=["嘉兴专属", "餐饮"], created_off=-26, updated_off=-1)

    add("CCB-2026-003", "CCB", "建行浙江分行文旅惠民立减", ["threshold_reduction", "travel"], "branch", ["330100", "330600", "330400"], -15, 45,
        "建行浙江省分行信用卡在杭绍嘉指定文旅商户消费满150减30元", "discount",
        discount=0.8, cap=60, cap_period="per_month", threshold_amt=150,
        channels=["app", "wechat"], tags=["浙江分行", "文旅"], created_off=-10, updated_off=-1)

    # ===== 3. Boundary Case: Explicit exclude_area_codes=['330200'] =====
    add("ICBC-2026-003", "ICBC", "浙江片区商户立减（规则标明不含宁波）", ["threshold_reduction", "merchant"], "province", ["330000"], -20, 40,
        "工行浙江省分行联动立减活动（条款显式标注不含宁波地区，用于验证排除优先级）", "discount",
        exclude=["330200"], discount=0.85, cap=50, cap_period="per_month", threshold_amt=100,
        channels=["app", "wechat"], tags=["排除边界样本", "浙江"], created_off=-18, updated_off=-2)

    # ===== 4. Boundary Cases: Ningbo-Exclusive Activities (must be excluded in zj_excl_nb, shown in zj_all & national) =====
    add("NBCB-2026-001", "NBCB", "宁波银行本地新户首刷礼", ["new_card", "first_spend"], "city", ["330200"], -25, 65,
        "宁波地区新户发卡30天内首刷满99元赠150元本地商超券", "gift",
        gift_val=150, cap=150, cap_period="per_year", threshold_amt=99,
        audience=["新户"], channels=["app", "offline"], tags=["宁波专属", "新户礼"], created_off=-20, updated_off=-1)

    add("NBTSB-2026-001", "NBTSB", "宁波通商本地餐饮周末满100减25", ["threshold_reduction", "dining"], "city", ["330200"], -30, 50,
        "宁波市合作餐饮门店周末使用宁波通商信用卡满100减25元", "discount",
        discount=0.75, cap=50, cap_period="per_month", threshold_amt=100,
        channels=["app", "offline"], tags=["宁波专属", "餐饮"], created_off=-25, updated_off=-2)

    add("ICBC-2026-004", "ICBC", "工商银行宁波分行专属加油立减", ["threshold_reduction", "fuel"], "branch", ["330200"], -15, 45,
        "仅限宁波分行发卡持卡人于宁波合作油站满200元立减25元", "discount",
        discount=0.875, cap=50, cap_period="per_month", threshold_amt=200,
        audience=["车主"], channels=["app", "wechat"], tags=["宁波分行专属", "加油"], created_off=-12, updated_off=-1)

    # Boundary case: Ningbo-headquartered bank with a NATIONAL general activity (should be RETAINED in zj_excl_nb per PRD 2.2!)
    add("NBCB-2026-002", "NBCB", "宁波银行全国通用线上支付返现", ["cashback", "online"], "national", [], -40, 80,
        "宁波银行信用卡全国通用线上快捷支付享3%返现（验证发卡行属地≠活动适用地）", "cashback",
        cashback=3, cap=80, cap_period="per_month", threshold_amt=100,
        channels=["app", "official_site"], tags=["全国通用", "口径边界样本"], created_off=-35, updated_off=-2)

    # ===== 5. Boundary Cases: Other Provinces Exclusive (excluded in zj_excl_nb & zj_all, shown in national) =====
    add("BJBANK-2026-001", "BJBANK", "北京京彩商圈消费满200减40", ["threshold_reduction", "dining"], "city", ["110000"], -25, 55,
        "北京市朝阳、海淀合作商圈餐饮购物满200元立减40元", "discount",
        discount=0.8, cap=80, cap_period="per_month", threshold_amt=200,
        channels=["app", "offline"], tags=["北京专属"], created_off=-20, updated_off=-2)

    add("SHBANK-2026-001", "SHBANK", "上海美好生活咖啡饮品半价", ["merchant", "dining"], "city", ["310000"], -30, 60,
        "上海市合作连锁咖啡品牌周二至周四5折优惠，封顶20元", "discount",
        discount=0.5, cap=40, cap_period="per_month", threshold_amt=20,
        channels=["app", "wechat"], tags=["上海专属", "餐饮"], created_off=-28, updated_off=-1)

    add("JSBANK-2026-001", "JSBANK", "江苏苏宁商圈满150减30", ["threshold_reduction", "supermarket"], "province", ["320000"], -20, 40,
        "江苏省内合作商超百货消费满150元立减30元", "discount",
        discount=0.8, cap=60, cap_period="per_month", threshold_amt=150,
        channels=["app", "offline"], tags=["江苏专属"], created_off=-18, updated_off=-3)

    add("CGB-2026-002", "CGB", "广东地区早茶餐饮满100减25", ["threshold_reduction", "dining"], "province", ["440000"], -35, 55,
        "广东省合作早茶酒楼周末满100元立减25元", "discount",
        discount=0.75, cap=50, cap_period="per_month", threshold_amt=100,
        channels=["app", "offline"], tags=["广东专属", "餐饮"], created_off=-32, updated_off=-2)

    add("HSBC_CN-2026-001", "HSBC_CN", "汇丰中国卓越理财旅行保险权益", ["insurance", "travel"], "national", [], -150, 210,
        "使用汇丰中国信用卡支付机票全款享最高300万元航意及延误险", "service",
        long_term=True, cards=["卓越理财旅行卡"], brands=["银联", "Mastercard"], audience=["高端", "商旅"],
        tags=["保险权益", "外资行", "非数值权益"], created_off=-140, updated_off=-4)

    add("SCB_CN-2026-001", "SCB_CN", "渣打臻程海淘返现8%", ["cashback", "overseas"], "national", [], -60, 90,
        "渣打臻程信用卡境外线上商户单月满额享8%返现，月封顶500元", "cashback",
        cashback=8, cap=500, cap_period="per_month", threshold_amt=2000,
        cards=["臻程白金卡"], brands=["Visa"], audience=["高端", "跨境"],
        conf_level="C", verified=False, tags=["外资行", "境外"], created_off=-55, updated_off=-18)

    # ===== 6. Boundary Cases: Ended Activities (spread over past months for trend chart & history toggle) =====
    add("CMB-2026-004", "CMB", "秋季餐饮消费返现（已结束）", ["cashback", "dining"], "national", [], -120, -35,
        "秋季合作餐饮消费满300元返30元刷卡金（历史已结束样本）", "cashback",
        cashback=10, cap=90, cap_period="per_month", threshold_amt=300,
        tags=["历史活动", "餐饮"], created_off=-120, updated_off=-35)

    add("ICBC-2026-005", "ICBC", "暑期出游机酒满1000减100（已结束）", ["threshold_reduction", "travel"], "national", [], -170, -80,
        "暑期指定航司及酒店平台消费满1000元立减100元（历史已结束样本）", "discount",
        discount=0.9, cap=200, cap_period="per_year", threshold_amt=1000,
        tags=["历史活动", "暑期"], created_off=-170, updated_off=-80)

    add("HZBANK-2026-003", "HZBANK", "杭州春季茶饮节满30减10（已结束）", ["threshold_reduction", "dining"], "city", ["330100"], -240, -180,
        "杭州合作茶饮门店春季满30元立减10元（历史已结束样本）", "discount",
        discount=0.67, cap=30, cap_period="per_month", threshold_amt=30,
        tags=["历史活动", "杭州专属"], created_off=-240, updated_off=-180)

    add("NJBANK-2026-001", "NJBANK", "南京鑫梦享国庆商超满减（已结束）", ["threshold_reduction", "supermarket"], "city", ["320100"], -95, -60,
        "南京市合作商超国庆满120元立减25元（历史已结束样本）", "discount",
        discount=0.79, cap=50, cap_period="per_month", threshold_amt=120,
        tags=["历史活动", "南京专属"], created_off=-95, updated_off=-60)

    with target_csv.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)


def parse_list(raw: str) -> list[str]:
    if not raw or not raw.strip():
        return []
    return [item.strip() for item in raw.split("|") if item.strip()]


def parse_float(raw: str) -> Optional[float]:
    if raw is None or not str(raw).strip():
        return None
    return float(str(raw).strip())


def build() -> None:
    today = datetime.now(TZ_CN).date()
    now_iso = datetime.now(TZ_CN).isoformat(timespec="seconds")

    banks_raw = json.loads((DATA_DIR / "banks.json").read_text(encoding="utf-8"))
    dict_raw = json.loads((DATA_DIR / "dict.json").read_text(encoding="utf-8"))
    bank_map = {b["code"]: b for b in banks_raw}

    ACTIVITIES_CSV_DIR.mkdir(parents=True, exist_ok=True)
    csv_files = sorted(ACTIVITIES_CSV_DIR.glob("*.csv"))
    is_mock = False
    if not csv_files:
        seed_path = ACTIVITIES_CSV_DIR / "seed_mock.csv"
        generate_seed_csv(seed_path, today)
        csv_files = [seed_path]
        is_mock = True
    elif all("mock" in p.name.lower() for p in csv_files):
        is_mock = True

    dedup_map: dict[str, ActivityModel] = {}
    errors: list[str] = []
    duplicate_count = 0

    for csv_path in csv_files:
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for idx, row in enumerate(reader, start=2):
                try:
                    code = row["issuer_code"].strip()
                    if code not in bank_map:
                        raise ValueError(f"Unknown issuer_code: {code}")
                    bank = bank_map[code]

                    is_long_term = row.get("is_long_term", "").strip().lower() == "true"
                    start_str = row["start_date"].strip()
                    end_str = row["end_date"].strip()
                    status = derive_status(start_str, end_str, today)

                    threshold_obj = None
                    if row.get("threshold_json", "").strip():
                        threshold_obj = json.loads(row["threshold_json"])

                    benefit = BenefitModel(
                        type=row["benefit_type"].strip(),  # type: ignore[arg-type]
                        cashback_rate=parse_float(row.get("cashback_rate", "")),
                        discount_rate=parse_float(row.get("discount_rate", "")),
                        cap_amount=parse_float(row.get("cap_amount", "")),
                        cap_period=row.get("cap_period", "").strip() or None,  # type: ignore[arg-type]
                        threshold_amount=parse_float(row.get("threshold_amount", "")),
                        points_multiplier=parse_float(row.get("points_multiplier", "")),
                        installment_fee_rate=parse_float(row.get("installment_fee_rate", "")),
                        gift_value_est=parse_float(row.get("gift_value_est", "")),
                        benefit_score=None,
                    )

                    cards = parse_list(row.get("card_products", ""))
                    area_scope = row["area_scope"].strip()
                    benefit.benefit_score = calc_benefit_score(
                        benefit=benefit,
                        area_scope=area_scope,  # type: ignore[arg-type]
                        start_str=start_str,
                        end_str=end_str,
                        is_long_term=is_long_term,
                        card_products=cards,
                        threshold=threshold_obj,
                    )

                    act = ActivityModel(
                        id=row["id"].strip(),
                        issuer_code=code,
                        issuer_name=bank["name"],
                        issuer_tier=bank["tier"],
                        title=row["title"].strip(),
                        title_raw=row.get("title_raw", "").strip() or None,
                        activity_types=parse_list(row["activity_types"]),
                        card_products=cards,
                        card_brands=parse_list(row.get("card_brands", "")),
                        target_audience=parse_list(row.get("target_audience", "")),
                        area_scope=area_scope,  # type: ignore[arg-type]
                        area_codes=parse_list(row.get("area_codes", "")),
                        exclude_area_codes=parse_list(row.get("exclude_area_codes", "")),
                        start_date=start_str,
                        end_date=end_str,
                        is_long_term=is_long_term,
                        status=status,
                        summary=row["summary"].strip(),
                        benefit=benefit,
                        threshold=threshold_obj,
                        participate_steps=parse_list(row.get("participate_steps", "")),
                        limit_note=row.get("limit_note", "").strip() or None,
                        channel=parse_list(row["channel"]),
                        sources=[
                            ActivitySourceModel(
                                name=row["source_name"].strip(),
                                url=row["source_url"].strip(),
                                published_at=row["source_published_at"].strip(),
                                is_primary=True,
                            )
                        ],
                        confidence=ConfidenceModel(
                            level=row["confidence_level"].strip(),  # type: ignore[arg-type]
                            verified=row.get("verified", "").strip().lower() == "true",
                            verified_at=row.get("verified_at", "").strip() or None,
                        ),
                        tags=parse_list(row.get("tags", "")),
                        raw_text=row.get("raw_text", "").strip() or None,
                        created_at=row["created_at"].strip(),
                        updated_at=row["updated_at"].strip(),
                        version=int(row.get("version", "1") or 1),
                    )

                    key_raw = f"{act.issuer_code}|{normalize_title(act.title)}|{act.start_date}|{act.end_date}"
                    dedup_key = hashlib.sha256(key_raw.encode("utf-8")).hexdigest()[:16]
                    if dedup_key in dedup_map:
                        duplicate_count += 1
                        existing = dedup_map[dedup_key]
                        # Merge sources across channels
                        existing_urls = {s.url for s in existing.sources}
                        for src in act.sources:
                            if src.url not in existing_urls:
                                src.is_primary = False
                                existing.sources.append(src)
                        if act.created_at < existing.created_at:
                            existing.created_at = act.created_at
                    else:
                        dedup_map[dedup_key] = act
                except Exception as exc:  # noqa: BLE001
                    errors.append(f"{csv_path.name}:{idx}: {exc}")

    if errors:
        print("Validation errors found:")
        for e in errors:
            print("  -", e)
        raise SystemExit(1)

    activities = sorted(dedup_map.values(), key=lambda a: (a.issuer_code, a.id))

    # Write outputs cleanly
    if PUBLIC_ACTS_DIR.exists():
        shutil.rmtree(PUBLIC_ACTS_DIR)
    PUBLIC_ACTS_DIR.mkdir(parents=True, exist_ok=True)

    # Copy master data & dict
    (PUBLIC_DATA_DIR / "banks.json").write_text(
        json.dumps(banks_raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (PUBLIC_DATA_DIR / "dict.json").write_text(
        json.dumps(dict_raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    by_issuer: dict[str, list[dict[str, Any]]] = defaultdict(list)
    index_items: list[dict[str, Any]] = []

    for act in activities:
        dumped = act.model_dump(mode="json", exclude_none=False)
        by_issuer[act.issuer_code].append(dumped)
        index_items.append(
            {
                "id": act.id,
                "issuer_code": act.issuer_code,
                "issuer_name": act.issuer_name,
                "issuer_tier": act.issuer_tier,
                "title": act.title,
                "summary": act.summary,
                "activity_types": act.activity_types,
                "card_products": act.card_products,
                "card_brands": act.card_brands,
                "target_audience": act.target_audience,
                "area_scope": act.area_scope,
                "area_codes": act.area_codes,
                "exclude_area_codes": act.exclude_area_codes,
                "start_date": act.start_date,
                "end_date": act.end_date,
                "is_long_term": act.is_long_term,
                "status": act.status,
                "benefit": dumped["benefit"],
                "channel": act.channel,
                "confidence": dumped["confidence"],
                "sources_count": len(act.sources),
                "primary_source_url": act.sources[0].url,
                "tags": act.tags,
                "created_at": act.created_at,
                "updated_at": act.updated_at,
                "version": act.version,
            }
        )

    for code, shard in sorted(by_issuer.items()):
        shard_path = PUBLIC_ACTS_DIR / f"{code}.json"
        shard_path.write_text(json.dumps(shard, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    (PUBLIC_DATA_DIR / "index.json").write_text(
        json.dumps(index_items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    covered_t1 = {a.issuer_code for a in activities if a.issuer_tier == "T1"}
    covered_t2 = {a.issuer_code for a in activities if a.issuer_tier == "T2"}
    covered_t3 = {a.issuer_code for a in activities if a.issuer_tier == "T3"}
    total_t1 = sum(1 for b in banks_raw if b["tier"] == "T1" and b.get("active", True))
    total_t2 = sum(1 for b in banks_raw if b["tier"] == "T2" and b.get("active", True))
    total_t3 = sum(1 for b in banks_raw if b["tier"] == "T3" and b.get("active", True))
    max_updated = max((a.updated_at for a in activities), default=now_iso)

    iso_year, iso_week, _ = today.isocalendar()
    manifest = {
        "version": f"{iso_year}.W{iso_week:02d}",
        "generated_at": now_iso,
        "last_updated": max_updated[:10],
        "mock": is_mock,
        "total_activities": len(activities),
        "active_activities": sum(1 for a in activities if a.status != "ended"),
        "duplicates_merged": duplicate_count,
        "shards": sorted(by_issuer.keys()),
        "coverage": {
            "T1": {"covered": len(covered_t1), "total": total_t1},
            "T2": {"covered": len(covered_t2), "total": total_t2},
            "T3": {"covered": len(covered_t3), "total": total_t3},
        },
        "validation": {
            "passed": True,
            "errors": 0,
            "verified_ratio": round(
                sum(1 for a in activities if a.confidence.level == "A") / max(1, len(activities)), 4
            ),
        },
    }

    (PUBLIC_DATA_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(
        f"Built {len(activities)} activities across {len(by_issuer)} shards "
        f"(T1: {len(covered_t1)}/{total_t1}, T2: {len(covered_t2)}/{total_t2}, T3: {len(covered_t3)}/{total_t3}, "
        f"mock={is_mock})."
    )


if __name__ == "__main__":
    build()
