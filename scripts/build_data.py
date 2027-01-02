#!/usr/bin/env python3
"""Build static JSON datasets from real CSV sources in data/activities/*.csv.

Pipeline:
1. Read all published data/activities/*.csv files (excluding any pending_review*.csv)
2. Validate every record with Pydantic (including start_date <= end_date)
3. Deduplicate on (issuer_code, normalize(title), start_date, end_date)
4. Derive status dynamically against Asia/Shanghai today (auto-offlining expired items)
5. Derive benefit_score & is_new (newly discovered / added within 3 days, never for ended items)
6. Write public/data/{manifest.json, index.json, banks.json, dict.json, sync_log.json, activities/*.json}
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

from pydantic import BaseModel, Field, field_validator, model_validator

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ACTIVITIES_CSV_DIR = DATA_DIR / "activities"
COMMUNITY_CSV_PATH = DATA_DIR / "community_activities.csv"
PENDING_REVIEW_PATH = DATA_DIR / "pending_review.csv"
SYNC_LOG_PATH = DATA_DIR / "sync_log.json"
PUBLIC_DATA_DIR = ROOT / "public" / "data"
PUBLIC_ACTS_DIR = PUBLIC_DATA_DIR / "activities"

TZ_CN = timezone(timedelta(hours=8))
NEW_WINDOW_DAYS = 3

IssuerTier = Literal["T1", "T2", "T3", "T4", "NETWORK"]
AreaScope = Literal["national", "province", "city", "branch", "online"]
ActivityStatus = Literal["upcoming", "active", "ending_soon", "ended"]
CommunityPlatform = Literal["flyert", "smzdm", "51credit", "cardholder"]
CommunityCategory = Literal[
    "targeted",
    "stacking",
    "points_mileage",
    "overseas_pay",
    "retention_benefit",
    "alert",
]
CommunityHeatLevel = Literal["hot", "verified_tip", "targeted_only"]
BenefitType = Literal["cashback", "discount", "points", "gift", "fee_waiver", "service"]
ActivityTypeLiteral = Literal[
    "new_card", "first_spend", "referral",
    "cashback", "threshold_reduction", "merchant", "online",
    "points_multiplier", "points_exchange",
    "installment", "bill", "cash_advance",
    "lounge", "travel", "health", "insurance", "other_benefit",
    "dining", "fuel", "supermarket", "transport", "overseas", "entertainment",
    "festival", "lottery", "other",
]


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
    activity_types: list[ActivityTypeLiteral] = Field(min_length=1)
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
    is_new: bool = False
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

    @model_validator(mode="after")
    def validate_date_order_and_status(self) -> "ActivityModel":
        if date.fromisoformat(self.start_date) > date.fromisoformat(self.end_date):
            raise ValueError(f"start_date ({self.start_date}) > end_date ({self.end_date})")
        if self.status == "ended" and self.is_new:
            raise ValueError(f"Ended activity {self.id} cannot have is_new=True")
        return self


class CommunityActivityModel(BaseModel):
    id: str
    issuer_code: str
    issuer_name: str
    issuer_tier: IssuerTier
    title: str
    source_platform: CommunityPlatform
    source_board: str
    source_url: str
    category: CommunityCategory
    heat_level: CommunityHeatLevel
    card_products: list[str] = Field(default_factory=list)
    card_brands: list[str] = Field(default_factory=list)
    start_date: str
    end_date: str
    is_long_term: bool = False
    status: ActivityStatus
    summary: str
    entry_path: str
    community_feedback: str
    tags: list[str] = Field(default_factory=list)
    reported_at: str
    updated_at: str

    @field_validator("start_date", "end_date", "reported_at")
    @classmethod
    def validate_iso_date(cls, v: str) -> str:
        date.fromisoformat(v)
        return v

    @model_validator(mode="after")
    def validate_date_order(self) -> "CommunityActivityModel":
        if date.fromisoformat(self.start_date) > date.fromisoformat(self.end_date):
            raise ValueError(f"start_date ({self.start_date}) > end_date ({self.end_date})")
        return self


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


def normalize_title(title: str) -> str:
    cleaned = re.sub(r"[\s\-—·•!！?？【】\[\]()（）\"“”'‘’]", "", title)
    for noise in ("限时", "火爆", "重磅", "独家"):
        cleaned = cleaned.replace(noise, "")
    return cleaned.lower()


def derive_status(start_str: str, end_str: str, today: date, is_long_term: bool = False) -> ActivityStatus:
    start = date.fromisoformat(start_str)
    end = date.fromisoformat("2099-12-31") if is_long_term else date.fromisoformat(end_str)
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
    if (
        benefit.type == "service"
        and benefit.cashback_rate is None
        and benefit.discount_rate is None
        and benefit.cap_amount is None
    ):
        return None

    direct = 0.0
    if benefit.cashback_rate is not None:
        direct = min(45.0, max(0.0, (benefit.cashback_rate / 10.0) * 45.0))
    elif benefit.discount_rate is not None:
        save_pct = (1.0 - benefit.discount_rate) * 100.0
        direct = min(45.0, max(0.0, (save_pct / 10.0) * 45.0))
    elif benefit.points_multiplier is not None:
        direct = min(45.0, max(0.0, benefit.points_multiplier * 4.5))
    elif benefit.installment_fee_rate is not None:
        direct = min(45.0, max(10.0, 42.0 - benefit.installment_fee_rate * 4000.0))
    elif benefit.gift_value_est is not None:
        direct = min(45.0, max(10.0, (benefit.gift_value_est / 500.0) * 45.0))

    cap_val = benefit.cap_amount if benefit.cap_amount is not None else benefit.gift_value_est
    cap_score = 0.0
    if cap_val is not None and cap_val > 0:
        cap_score = min(20.0, 20.0 * math.log10(1.0 + cap_val / 10.0) / math.log10(101.0))

    min_spend = benefit.threshold_amount
    if min_spend is None and threshold and isinstance(threshold.get("min_spend"), (int, float)):
        min_spend = float(threshold["min_spend"])
    needs_asset_or_vip = any(
        k in "".join(card_products) for k in ("钻石", "无限", "黑金", "私行", "经典白", "百夫长")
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

    scope_map = {
        "national": 10.0,
        "province": 6.0,
        "online": 6.0,
        "city": 4.0,
        "branch": 2.0,
    }
    area_score = scope_map[area_scope]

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


def parse_list(raw: str) -> list[str]:
    if not raw or not raw.strip():
        return []
    return [item.strip() for item in raw.split("|") if item.strip()]


def parse_float(raw: str) -> Optional[float]:
    if raw is None or not str(raw).strip():
        return None
    return float(str(raw).strip())


def is_recent_new(created_at: str, status: ActivityStatus, today: date) -> bool:
    if status == "ended":
        return False
    try:
        created_day = date.fromisoformat(created_at[:10])
    except ValueError:
        return False
    return 0 <= (today - created_day).days <= NEW_WINDOW_DAYS


def count_pending_review(pending_path: Path) -> int:
    if not pending_path.exists():
        return 0
    count = 0
    with pending_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            status = (row.get("review_status") or "pending").strip().lower()
            if status == "pending":
                count += 1
    return count


def build(
    sync_summary: Optional[dict[str, Any]] = None,
    *,
    now: Optional[datetime] = None,
    data_dir: Path = DATA_DIR,
    public_data_dir: Path = PUBLIC_DATA_DIR,
    quiet: bool = False,
) -> dict[str, Any]:
    current_now = now or datetime.now(TZ_CN)
    if current_now.tzinfo is None:
        current_now = current_now.replace(tzinfo=TZ_CN)
    today = current_now.date()
    now_iso = current_now.isoformat(timespec="seconds")

    activities_csv_dir = data_dir / "activities"
    pending_review_path = data_dir / "pending_review.csv"
    sync_log_path = data_dir / "sync_log.json"
    public_acts_dir = public_data_dir / "activities"

    banks_raw = json.loads((data_dir / "banks.json").read_text(encoding="utf-8"))
    dict_raw = json.loads((data_dir / "dict.json").read_text(encoding="utf-8"))
    bank_map = {b["code"]: b for b in banks_raw}

    activities_csv_dir.mkdir(parents=True, exist_ok=True)
    csv_files = [
        p
        for p in sorted(activities_csv_dir.glob("*.csv"))
        if not p.name.lower().startswith("pending_review")
    ]
    if not csv_files:
        raise SystemExit(f"ERROR: No CSV files found in {activities_csv_dir}/*.csv")

    is_mock = all("mock" in p.name.lower() for p in csv_files)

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
                    status = derive_status(start_str, end_str, today, is_long_term=is_long_term)
                    created_str = row["created_at"].strip()

                    tags = parse_list(row.get("tags", ""))
                    if "日期未核实" in tags:
                        raise ValueError(
                            f"Activity {row.get('id', '?')} has unverified date tag; must stay in pending_review.csv"
                        )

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
                        is_new=is_recent_new(created_str, status, today),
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
                        tags=tags,
                        raw_text=row.get("raw_text", "").strip() or None,
                        created_at=created_str,
                        updated_at=row["updated_at"].strip(),
                        version=int(row.get("version", "1") or 1),
                    )

                    key_raw = f"{act.issuer_code}|{normalize_title(act.title)}|{act.start_date}|{act.end_date}"
                    dedup_key = hashlib.sha256(key_raw.encode("utf-8")).hexdigest()[:16]
                    if dedup_key in dedup_map:
                        duplicate_count += 1
                        existing = dedup_map[dedup_key]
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

    if public_acts_dir.exists():
        shutil.rmtree(public_acts_dir)
    public_acts_dir.mkdir(parents=True, exist_ok=True)
    public_data_dir.mkdir(parents=True, exist_ok=True)

    (public_data_dir / "banks.json").write_text(
        json.dumps(banks_raw, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (public_data_dir / "dict.json").write_text(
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
                "is_new": act.is_new,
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
        shard_path = public_acts_dir / f"{code}.json"
        shard_path.write_text(json.dumps(shard, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    (public_data_dir / "index.json").write_text(
        json.dumps(index_items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    # Build strictly separated community/user-feedback reference dataset (public/data/community.json)
    community_csv_path = data_dir / "community_activities.csv"
    community_items: list[CommunityActivityModel] = []
    community_errors: list[str] = []
    if community_csv_path.exists():
        with community_csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            for idx, row in enumerate(csv.DictReader(f), start=2):
                try:
                    code = row["issuer_code"].strip()
                    if code not in bank_map:
                        raise ValueError(f"Unknown issuer_code: {code}")
                    bank = bank_map[code]
                    is_lt = row.get("is_long_term", "").strip().lower() == "true"
                    s_date = row["start_date"].strip()
                    e_date = row["end_date"].strip()
                    c_status = derive_status(s_date, e_date, today, is_long_term=is_lt)
                    community_items.append(
                        CommunityActivityModel(
                            id=row["id"].strip(),
                            issuer_code=code,
                            issuer_name=bank["name"],
                            issuer_tier=bank["tier"],
                            title=row["title"].strip(),
                            source_platform=row["source_platform"].strip(),  # type: ignore[arg-type]
                            source_board=row["source_board"].strip(),
                            source_url=row["source_url"].strip(),
                            category=row["category"].strip(),  # type: ignore[arg-type]
                            heat_level=row["heat_level"].strip(),  # type: ignore[arg-type]
                            card_products=parse_list(row.get("card_products", "")),
                            card_brands=parse_list(row.get("card_brands", "")),
                            start_date=s_date,
                            end_date=e_date,
                            is_long_term=is_lt,
                            status=c_status,
                            summary=row["summary"].strip(),
                            entry_path=row["entry_path"].strip(),
                            community_feedback=row["community_feedback"].strip(),
                            tags=parse_list(row.get("tags", "")),
                            reported_at=row["reported_at"].strip(),
                            updated_at=row["updated_at"].strip(),
                        )
                    )
                except Exception as exc:  # noqa: BLE001
                    community_errors.append(f"community_activities.csv:{idx}: {exc}")

    if community_errors:
        print("Community validation errors found:")
        for e in community_errors:
            print("  -", e)
        raise SystemExit(1)

    community_items.sort(key=lambda c: (0 if c.status != "ended" else 1, -int(c.reported_at.replace("-", "")), c.id))

    (public_data_dir / "community.json").write_text(
        json.dumps([c.model_dump(mode="json") for c in community_items], ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    community_active_count = sum(1 for c in community_items if c.status != "ended")

    covered_t1 = {a.issuer_code for a in activities if a.issuer_tier == "T1"}
    covered_t2 = {a.issuer_code for a in activities if a.issuer_tier == "T2"}
    covered_t3 = {a.issuer_code for a in activities if a.issuer_tier == "T3"}
    total_t1 = sum(1 for b in banks_raw if b["tier"] == "T1" and b.get("active", True))
    total_t2 = sum(1 for b in banks_raw if b["tier"] == "T2" and b.get("active", True))
    total_t3 = sum(1 for b in banks_raw if b["tier"] == "T3" and b.get("active", True))
    max_updated = max((a.updated_at for a in activities), default=now_iso)

    recent_new_ids = [a.id for a in activities if a.is_new]
    ended_ids = [a.id for a in activities if a.status == "ended"]
    pending_count = count_pending_review(pending_review_path)

    # Load sync log if exists
    sync_history: list[dict[str, Any]] = []
    if sync_log_path.exists():
        try:
            sync_history = json.loads(sync_log_path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            sync_history = []

    latest_sync = sync_summary or (
        sync_history[0]
        if sync_history
        else {
            "last_run_at": now_iso,
            "newly_added_ids": [],
            "newly_offline_ids": [],
            "total_offline_count": len(ended_ids),
            "checked_sources": 0,
            "reachable_sources": 0,
            "auto_discovered_count": 0,
            "pending_review_added_count": 0,
            "pending_review_count": pending_count,
            "expired_skipped_count": 0,
        }
    )

    (public_data_dir / "sync_log.json").write_text(
        json.dumps(sync_history[:30], ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    iso_year, iso_week, _ = today.isocalendar()
    manifest = {
        "version": f"{iso_year}.W{iso_week:02d}",
        "generated_at": now_iso,
        "last_updated": max_updated[:10],
        "mock": is_mock,
        "total_activities": len(activities),
        "active_activities": sum(1 for a in activities if a.status != "ended"),
        "new_activities_count": len(recent_new_ids),
        "offline_activities_count": len(ended_ids),
        "pending_review_count": pending_count,
        "community_activities_count": community_active_count,
        "community_total_count": len(community_items),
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
        "daily_sync": latest_sync,
    }

    (public_data_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    if not quiet:
        print(
            f"Built {len(activities)} real activities across {len(by_issuer)} shards "
            f"(active={manifest['active_activities']}, new={len(recent_new_ids)}, ended={len(ended_ids)}, "
            f"pending_review={pending_count}, community={community_active_count}/{len(community_items)}, "
            f"T1={len(covered_t1)}/{total_t1}, "
            f"T2={len(covered_t2)}/{total_t2}, T3={len(covered_t3)}/{total_t3}, mock={is_mock})."
        )
    return manifest


if __name__ == "__main__":
    build()
