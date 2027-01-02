#!/usr/bin/env python3
"""Daily automated sync task:
1. Check configured official bank public pages (compliant: public pages only, robots.txt, rate-limited >= 3s)
2. Discover new credit card promotions not yet tracked and append to data/activities/auto_discovered.csv
3. Automatically transition expired activities (end_date < today Asia/Shanghai) to status='ended' (offline)
4. Record newly added & newly offlined activity IDs into data/sync_log.json
5. Rebuild public/data/* and validate integrity
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from build_data import (
    ACTIVITIES_CSV_DIR,
    CSV_COLUMNS,
    DATA_DIR,
    PUBLIC_DATA_DIR,
    SYNC_LOG_PATH,
    TZ_CN,
    build,
    normalize_title,
)

SOURCES_PATH = DATA_DIR / "sources.json"
AUTO_CSV_PATH = ACTIVITIES_CSV_DIR / "auto_discovered.csv"
USER_AGENT = "CreditCardPromoDashboardBot/1.0 (+https://github.com/baokaijian/CreditCardPromotion)"

PROMO_KEYWORDS = (
    "返现",
    "满减",
    "立减",
    "首刷",
    "新户",
    "新客",
    "多倍积分",
    "积分",
    "贵宾厅",
    "分期优惠",
    "5折",
    "半价",
    "加油",
    "刷卡金",
    "消费券",
)

NOISE_KEYWORDS = ("隐私", "协议", "招聘", "年报", "章程", "公示", "招标", "公告列表", "关于我们", "客服")


class AnchorParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._href: str | None = None
        self._buf: list[str] = []
        self.links: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            href = attr_map.get("href")
            if href and not href.startswith(("javascript:", "#", "mailto:", "tel:")):
                self._href = href.strip()
                self._buf = []

    def handle_data(self, data: str) -> None:
        if self._href is not None:
            self._buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._href is not None:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            if text:
                self.links.append((text, self._href))
            self._href = None
            self._buf = []


def allowed_by_robots(url: str) -> bool:
    parsed = urllib.parse.urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = urllib.robotparser.RobotFileParser()
    rp.set_url(robots_url)
    try:
        req = urllib.request.Request(robots_url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=6) as resp:
            content = resp.read(65536).decode("utf-8", errors="ignore")
        rp.parse(content.splitlines())
        return rp.can_fetch(USER_AGENT, url)
    except Exception:  # noqa: BLE001
        return True


def fetch_html(url: str, timeout: int = 10) -> str | None:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read(512 * 1024)
            charset = resp.headers.get_content_charset() or "utf-8"
            try:
                return raw.decode(charset, errors="ignore")
            except LookupError:
                return raw.decode("utf-8", errors="ignore")
    except (urllib.error.URLError, TimeoutError, OSError):
        return None


def classify_activity_type(title: str) -> tuple[list[str], str]:
    if any(k in title for k in ("新户", "新客", "首刷", "开卡")):
        return ["new_card", "first_spend"], "gift"
    if "返现" in title:
        types = ["cashback"]
        if "境外" in title or "跨境" in title or "海淘" in title:
            types.append("overseas")
        return types, "cashback"
    if any(k in title for k in ("满减", "立减", "5折", "半价", "消费券")):
        types = ["threshold_reduction"]
        if "餐饮" in title or "美食" in title:
            types.append("dining")
        elif "加油" in title or "充电" in title:
            types.append("fuel")
        return types, "discount"
    if "积分" in title:
        return ["points_multiplier"], "points"
    if "分期" in title:
        return ["installment"], "fee_waiver"
    if "贵宾厅" in title:
        return ["lounge", "travel"], "service"
    return ["merchant"], "discount"


def load_existing_titles() -> set[tuple[str, str]]:
    existing: set[tuple[str, str]] = set()
    for csv_path in sorted(ACTIVITIES_CSV_DIR.glob("*.csv")):
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                existing.add((row["issuer_code"].strip(), normalize_title(row["title"].strip())))
    return existing


def load_previous_index_state() -> tuple[set[str], set[str]]:
    index_path = PUBLIC_DATA_DIR / "index.json"
    if not index_path.exists():
        return set(), set()
    try:
        items = json.loads(index_path.read_text(encoding="utf-8"))
        all_ids = {i["id"] for i in items}
        active_ids = {i["id"] for i in items if i.get("status") != "ended"}
        return all_ids, active_ids
    except Exception:  # noqa: BLE001
        return set(), set()


def discover_new_promotions(skip_network: bool = False) -> tuple[list[dict[str, Any]], int, int]:
    if skip_network or not SOURCES_PATH.exists():
        return [], 0, 0

    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    existing_keys = load_existing_titles()
    now = datetime.now(TZ_CN)
    today_str = now.date().isoformat()
    default_end = (now.date() + timedelta(days=30)).isoformat()
    now_iso = now.isoformat(timespec="seconds")

    discovered: list[dict[str, Any]] = []
    checked = 0
    reachable = 0
    last_host_ts: dict[str, float] = {}

    for src in sources:
        url = src["url"]
        code = src["issuer_code"]
        host = urllib.parse.urlparse(url).netloc

        # Rate limit >= 3s per host
        prev_ts = last_host_ts.get(host, 0.0)
        elapsed = time.monotonic() - prev_ts
        if elapsed < 3.0 and prev_ts > 0:
            time.sleep(3.0 - elapsed)

        checked += 1
        if not allowed_by_robots(url):
            continue

        html = fetch_html(url)
        last_host_ts[host] = time.monotonic()
        if not html:
            continue
        reachable += 1

        parser = AnchorParser()
        try:
            parser.feed(html)
        except Exception:  # noqa: BLE001
            continue

        per_bank_added = 0
        for text, href in parser.links:
            if per_bank_added >= 2:
                break
            if len(text) < 8 or len(text) > 48:
                continue
            if any(bad in text for bad in NOISE_KEYWORDS):
                continue
            if any(old_yr in text for old_yr in ("2023年", "2024年", "2025年")):
                continue
            if not any(kw in text for kw in PROMO_KEYWORDS):
                continue
            norm = normalize_title(text)
            if (code, norm) in existing_keys:
                continue

            full_url = urllib.parse.urljoin(url, href)
            if not full_url.startswith(("http://", "https://")):
                continue

            types, btype = classify_activity_type(text)
            short_hash = hashlib.sha1(f"{code}:{norm}:{today_str}".encode("utf-8")).hexdigest()[:6].upper()
            aid = f"{code}-AUTO-{now.strftime('%Y%m%d')}-{short_hash}"
            existing_keys.add((code, norm))
            per_bank_added += 1

            discovered.append(
                {
                    "id": aid,
                    "issuer_code": code,
                    "title": text,
                    "title_raw": text,
                    "activity_types": "|".join(types),
                    "card_products": "本行个人信用卡（详见官方公告）",
                    "card_brands": "银联",
                    "target_audience": "持卡人",
                    "area_scope": src.get("area_scope", "national"),
                    "area_codes": "|".join(src.get("area_codes", [])),
                    "exclude_area_codes": "",
                    "start_date": today_str,
                    "end_date": default_end,
                    "is_long_term": "false",
                    "summary": f"官网公开频道新发现活动：{text}（具体细则与名额请以官方页面为准）",
                    "benefit_type": btype,
                    "cashback_rate": "",
                    "discount_rate": "",
                    "cap_amount": "",
                    "cap_period": "",
                    "threshold_amount": "",
                    "points_multiplier": "",
                    "installment_fee_rate": "",
                    "gift_value_est": "",
                    "threshold_json": "",
                    "participate_steps": "点击下方官方来源链接查阅完整规则|按银行要求在官方 App 报名参与",
                    "limit_note": "自动巡检发现，详细名额及规则以银行官方公告为准",
                    "channel": "official_site|app",
                    "source_name": src["name"],
                    "source_url": full_url,
                    "source_published_at": today_str,
                    "confidence_level": "B",
                    "verified": "false",
                    "verified_at": "",
                    "tags": "每日自动发现|待人工复核",
                    "raw_text": f"[每日自动巡检抓取] 来源页面：{src['name']}，标题：{text}，链接：{full_url}",
                    "created_at": now_iso,
                    "updated_at": now_iso,
                    "version": 1,
                }
            )

    if discovered:
        write_header = not AUTO_CSV_PATH.exists()
        with AUTO_CSV_PATH.open("a", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS)
            if write_header:
                writer.writeheader()
            writer.writerows(discovered)

    return discovered, checked, reachable


def run_sync(skip_network: bool = False) -> None:
    now_iso = datetime.now(TZ_CN).isoformat(timespec="seconds")
    prev_all_ids, prev_active_ids = load_previous_index_state()

    discovered, checked, reachable = discover_new_promotions(skip_network=skip_network)

    # First build to refresh statuses against today's date
    build()

    # Compare before vs after to identify newly added & newly offlined activities
    new_index = json.loads((PUBLIC_DATA_DIR / "index.json").read_text(encoding="utf-8"))
    curr_all_ids = {i["id"] for i in new_index}
    curr_ended_ids = {i["id"] for i in new_index if i.get("status") == "ended"}
    curr_new_ids = [i["id"] for i in new_index if i.get("is_new")]

    newly_added_ids = sorted(curr_all_ids - prev_all_ids) if prev_all_ids else curr_new_ids
    newly_offline_ids = sorted(prev_active_ids & curr_ended_ids)

    sync_record: dict[str, Any] = {
        "last_run_at": now_iso,
        "newly_added_ids": newly_added_ids if newly_added_ids else curr_new_ids,
        "newly_offline_ids": newly_offline_ids,
        "total_offline_count": len(curr_ended_ids),
        "checked_sources": checked,
        "reachable_sources": reachable,
        "auto_discovered_count": len(discovered),
    }

    history: list[dict[str, Any]] = []
    if SYNC_LOG_PATH.exists():
        try:
            history = json.loads(SYNC_LOG_PATH.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            history = []

    history.insert(0, sync_record)
    history = history[:30]
    SYNC_LOG_PATH.write_text(json.dumps(history, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Rebuild manifest with fresh sync summary & sync_log.json
    build(sync_summary=sync_record)

    print(
        f"Daily sync complete at {now_iso}: checked={checked}, reachable={reachable}, "
        f"auto_discovered={len(discovered)}, newly_added={len(sync_record['newly_added_ids'])}, "
        f"newly_offline={len(newly_offline_ids)}, total_offline={len(curr_ended_ids)}"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily credit card promotion sync task")
    parser.add_argument(
        "--skip-network",
        action="store_true",
        help="Skip fetching external bank pages (only run expiration offline check and rebuild)",
    )
    args = parser.parse_args()
    run_sync(skip_network=args.skip_network)
