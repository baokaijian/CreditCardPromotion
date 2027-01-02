#!/usr/bin/env python3
"""Daily automated sync task:
1. Check configured official bank public pages (compliant: public pages only, robots.txt, rate-limited >= 3s)
2. For each newly discovered promotion link, fetch its detail page and extract its REAL start/end dates
   - NEVER fabricate start_date=today / end_date=today+30d
   - Real end_date < today (expired): skip publishing (record in data/expired_seen.json so not re-fetched)
   - Missing / unverified / invalid date or unreachable detail page: route to data/pending_review.csv (isolated)
   - Verified dates with end_date >= today: append to data/activities/auto_discovered.csv
3. Automatically transition previously active expired activities (end_date < today Asia/Shanghai) to status='ended'
4. Record accurate newly_added_ids (empty on zero-new runs; never includes ended items) & newly_offline_ids in data/sync_log.json
5. Rebuild public/data/* and validate integrity
"""

from __future__ import annotations

import argparse
import calendar
import csv
import hashlib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from dataclasses import dataclass
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Callable, Optional

from build_data import (
    ACTIVITIES_CSV_DIR,
    CSV_COLUMNS,
    DATA_DIR,
    PENDING_REVIEW_PATH,
    PUBLIC_DATA_DIR,
    SYNC_LOG_PATH,
    TZ_CN,
    build,
    count_pending_review,
    normalize_title,
)

SOURCES_PATH = DATA_DIR / "sources.json"
AUTO_CSV_PATH = ACTIVITIES_CSV_DIR / "auto_discovered.csv"
EXPIRED_SEEN_PATH = DATA_DIR / "expired_seen.json"
USER_AGENT = "CreditCardPromoDashboardBot/1.0 (+https://github.com/baokaijian/CreditCardPromotion)"

PENDING_REVIEW_COLUMNS = [
    "id",
    "issuer_code",
    "title",
    "source_name",
    "source_url",
    "discovered_at",
    "reason",
    "raw_date_snippet",
    "extracted_start_date",
    "extracted_end_date",
    "review_status",
]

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
    "有礼",
    "金喜",
)

NOISE_KEYWORDS = ("隐私", "协议", "招聘", "年报", "章程", "公示", "招标", "公告列表", "关于我们", "客服")

TIME_LABEL_RE = re.compile(
    r"(?:活动开展时间|活动有效时间|活动起止时间|活动时间|活动期限|活动期间|优惠时间|活动日期|消费统计时间|交易统计时间|有效期限|有效期)\s*[：:\s]"
)

SECONDARY_SECTION_RE = re.compile(
    r"(?:活动对象|参与对象|适用对象|发卡时间|核卡时间|开卡时间|批核时间|领奖时间|兑奖时间|抽奖时间|券有效期|优惠券有效期|(?:\n|\s)[二三四五六七八九十]+、|(?:\n|\s)[2-9]\.)"
)

IGNORE_LINE_KEYWORDS = (
    "活动对象",
    "参与对象",
    "发卡",
    "核卡",
    "开卡",
    "批核",
    "领奖时间",
    "兑奖时间",
    "券有效期",
    "优惠券有效期",
    "版权所有",
    "Copyright",
    "ICP备",
)

SEP_PATTERN = r"(?:起?\s*(?:至|到|[-—–~～]+)\s*)"
TIME_SUFFIX = r"(?:\s*\d{1,2}:\d{2}(?::\d{2})?)?"

# 1) Full Y-M-D to Full Y-M-D (Chinese or numeric separators)
FULL_DATE_RANGE_RE = re.compile(
    r"(?P<y1>20\d{2})\s*(?:年|[-./])\s*(?P<m1>\d{1,2})\s*(?:月|[-./])\s*(?P<d1>\d{1,2})\s*日?"
    + TIME_SUFFIX
    + r"\s*"
    + SEP_PATTERN
    + r"(?P<y2>20\d{2})\s*(?:年|[-./])\s*(?P<m2>\d{1,2})\s*(?:月|[-./])\s*(?P<d2>\d{1,2})\s*日?"
)

# 2) Full Y-M-D to 次年 M-D
NEXT_YEAR_DATE_RANGE_RE = re.compile(
    r"(?P<y1>20\d{2})\s*(?:年|[-./])\s*(?P<m1>\d{1,2})\s*(?:月|[-./])\s*(?P<d1>\d{1,2})\s*日?"
    + TIME_SUFFIX
    + r"\s*"
    + SEP_PATTERN
    + r"次年\s*(?P<m2>\d{1,2})\s*(?:月|[-./])\s*(?P<d2>\d{1,2})\s*日?"
)

# 3) Full Y-M-D to same-year M-D (e.g. 2026年1月1日至6月30日 or 2026.08.18-12.31)
SAME_YEAR_DATE_RANGE_RE = re.compile(
    r"(?P<y1>20\d{2})\s*(?:年|[-./])\s*(?P<m1>\d{1,2})\s*(?:月|[-./])\s*(?P<d1>\d{1,2})\s*日?"
    + TIME_SUFFIX
    + r"\s*"
    + SEP_PATTERN
    + r"(?!20\d{2})(?P<m2>\d{1,2})\s*(?:月|[-./])\s*(?P<d2>\d{1,2})\s*日?"
)

# 4) Cross-year month range (e.g. 2026年4月-2027年3月)
CROSS_YEAR_MONTH_RANGE_RE = re.compile(
    r"(?P<y1>20\d{2})\s*年\s*(?P<m1>\d{1,2})\s*月"
    + r"\s*"
    + SEP_PATTERN
    + r"(?P<y2>20\d{2})\s*年\s*(?P<m2>\d{1,2})\s*月"
)

# 5) Same-year month range (e.g. 2026年10月-12月 or 2026年10-12月)
SAME_YEAR_MONTH_RANGE_RE = re.compile(
    r"(?P<y1>20\d{2})\s*年\s*(?P<m1>\d{1,2})\s*月?\s*(?:至|到|[-—–~～]+)\s*(?!20\d{2})(?P<m2>\d{1,2})\s*月"
)

# 6) Title style: 2026年...（10-12月）
TITLE_YEAR_PAREN_MONTH_RE = re.compile(
    r"(?P<y1>20\d{2})\s*年[^()\n（）]{0,40}[（(]\s*(?P<m1>\d{1,2})\s*[-—–~～至到]+\s*(?P<m2>\d{1,2})\s*月\s*[）)]"
)

# 7) Open start with explicit end date (即日起至 / 截至 / 截止至)
EXPLICIT_END_DATE_RE = re.compile(
    r"(?:即日起至|自公告之日起至|自本公告发布之日起至|截至|截止至|截止时间[：:\s]*|截止日期[：:\s]*)"
    r"\s*(?P<y2>20\d{2})\s*(?:年|[-./])\s*(?P<m2>\d{1,2})\s*(?:月|[-./])\s*(?P<d2>\d{1,2})\s*日?"
)

URL_DATE_RE = re.compile(r"/(?P<y>20\d{2})(?P<m>0[1-9]|1[0-2])(?P<d>0[1-9]|[12]\d|3[01])(?:[_.-][^/]*)?\.html?(?:$|[?#])")


@dataclass
class DateExtractionResult:
    verified: bool
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    snippet: str = ""
    reason: str = ""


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


class HtmlTextExtractor(HTMLParser):
    """Extract clean visible text from HTML, stripping script/style and preserving block line breaks."""

    BLOCK_TAGS = {"p", "div", "br", "li", "tr", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "dd", "dt"}
    SKIP_TAGS = {"script", "style", "noscript", "template"}

    def __init__(self) -> None:
        super().__init__()
        self._skip_depth = 0
        self._parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t in self.SKIP_TAGS:
            self._skip_depth += 1
        elif self._skip_depth == 0 and t in self.BLOCK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in self.SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
        elif self._skip_depth == 0 and t in self.BLOCK_TAGS:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            self._parts.append(data)

    def get_text(self) -> str:
        raw = "".join(self._parts)
        lines = [re.sub(r"[ \t\r\u00a0]+", " ", ln).strip() for ln in raw.splitlines()]
        return "\n".join(ln for ln in lines if ln)


def html_to_text(html: str) -> str:
    extractor = HtmlTextExtractor()
    try:
        extractor.feed(html)
    except Exception:  # noqa: BLE001
        return re.sub(r"<[^>]+>", " ", html)
    return extractor.get_text()


def canonicalize_url(url: str) -> str:
    parsed = urllib.parse.urlparse(url.strip())
    scheme = (parsed.scheme or "https").lower()
    netloc = parsed.netloc.lower()
    path = parsed.path.rstrip("/") or "/"
    query = parsed.query
    return urllib.parse.urlunparse((scheme, netloc, path, "", query, ""))


def _safe_date(y: int, m: int, d: int) -> Optional[date]:
    if not (2020 <= y <= 2035):
        return None
    try:
        return date(y, m, d)
    except ValueError:
        return None


def _month_end_date(y: int, m: int) -> Optional[date]:
    if not (2020 <= y <= 2035) or not (1 <= m <= 12):
        return None
    last_day = calendar.monthrange(y, m)[1]
    return date(y, m, last_day)


def _extract_url_date(url: Optional[str]) -> Optional[date]:
    if not url:
        return None
    m = URL_DATE_RE.search(url)
    if not m:
        return None
    return _safe_date(int(m.group("y")), int(m.group("m")), int(m.group("d")))


def _parse_dates_in_snippet(snippet: str, today: date, url: Optional[str] = None) -> Optional[DateExtractionResult]:
    # 1. Full date range
    m = FULL_DATE_RANGE_RE.search(snippet)
    if m:
        s = _safe_date(int(m.group("y1")), int(m.group("m1")), int(m.group("d1")))
        e = _safe_date(int(m.group("y2")), int(m.group("m2")), int(m.group("d2")))
        if not s or not e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_calendar_date")
        if s > e:
            return DateExtractionResult(
                verified=False,
                start_date=s.isoformat(),
                end_date=e.isoformat(),
                snippet=m.group(0),
                reason="invalid_date_range",
            )
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 2. Next year range (YYYY年M月D日至次年M月D日)
    m = NEXT_YEAR_DATE_RANGE_RE.search(snippet)
    if m:
        y1 = int(m.group("y1"))
        s = _safe_date(y1, int(m.group("m1")), int(m.group("d1")))
        e = _safe_date(y1 + 1, int(m.group("m2")), int(m.group("d2")))
        if not s or not e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_calendar_date")
        if s > e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_date_range")
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 3. Same-year abbreviated end date (2026年1月1日至6月30日)
    m = SAME_YEAR_DATE_RANGE_RE.search(snippet)
    if m:
        y1 = int(m.group("y1"))
        s = _safe_date(y1, int(m.group("m1")), int(m.group("d1")))
        e = _safe_date(y1, int(m.group("m2")), int(m.group("d2")))
        if not s or not e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_calendar_date")
        if s > e:
            return DateExtractionResult(
                verified=False,
                start_date=s.isoformat(),
                end_date=e.isoformat(),
                snippet=m.group(0),
                reason="ambiguous_or_invalid_range",
            )
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 4. Cross-year month range (2026年4月-2027年3月)
    m = CROSS_YEAR_MONTH_RANGE_RE.search(snippet)
    if m:
        s = _safe_date(int(m.group("y1")), int(m.group("m1")), 1)
        e = _month_end_date(int(m.group("y2")), int(m.group("m2")))
        if not s or not e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_calendar_date")
        if s > e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_date_range")
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 5. Same-year month range (2026年10月-12月 or 2026年10-12月)
    m = SAME_YEAR_MONTH_RANGE_RE.search(snippet)
    if m:
        y1 = int(m.group("y1"))
        s = _safe_date(y1, int(m.group("m1")), 1)
        e = _month_end_date(y1, int(m.group("m2")))
        if not s or not e or s > e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_date_range")
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 6. Title style: 2026年...（10-12月）
    m = TITLE_YEAR_PAREN_MONTH_RE.search(snippet)
    if m:
        y1 = int(m.group("y1"))
        s = _safe_date(y1, int(m.group("m1")), 1)
        e = _month_end_date(y1, int(m.group("m2")))
        if not s or not e or s > e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_date_range")
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    # 7. Open start with explicit deadline (即日起至 / 截至 YYYY年M月D日)
    m = EXPLICIT_END_DATE_RE.search(snippet)
    if m:
        e = _safe_date(int(m.group("y2")), int(m.group("m2")), int(m.group("d2")))
        if not e:
            return DateExtractionResult(verified=False, snippet=m.group(0), reason="invalid_calendar_date")
        url_day = _extract_url_date(url)
        if url_day and url_day <= e:
            s = url_day
        else:
            s = min(today, e)
        return DateExtractionResult(verified=True, start_date=s.isoformat(), end_date=e.isoformat(), snippet=m.group(0))

    return None


def extract_activity_dates(
    title: str,
    body_text: str,
    *,
    today: date,
    url: Optional[str] = None,
) -> DateExtractionResult:
    """Extract verified real activity start_date and end_date from detail page text and title.

    Priority:
    1. Explicit labeled activity-time clause in detail body (truncated before 活动对象/核卡时间/领奖时间 etc.)
    2. Explicit date range in the activity title
    3. Unlabeled date ranges in non-excluded body lines
    Never fabricates default dates when none can be verified.
    """
    invalid_candidate: Optional[DateExtractionResult] = None

    # Priority 1: Explicit activity-time labels in body_text
    if body_text:
        for match in TIME_LABEL_RE.finditer(body_text):
            clause = body_text[match.end() : match.end() + 180]
            stop = SECONDARY_SECTION_RE.search(clause)
            if stop:
                clause = clause[: stop.start()]
            res = _parse_dates_in_snippet(clause, today=today, url=url)
            if res:
                if res.verified:
                    return res
                invalid_candidate = invalid_candidate or res

    # Priority 2: Explicit date range in title
    if title:
        res = _parse_dates_in_snippet(title, today=today, url=url)
        if res:
            if res.verified:
                return res
            invalid_candidate = invalid_candidate or res

    # Priority 3: Other body lines (excluding 活动对象/核卡/领奖/版权 lines)
    if body_text:
        for line in body_text.splitlines():
            if any(bad in line for bad in IGNORE_LINE_KEYWORDS):
                continue
            res = _parse_dates_in_snippet(line, today=today, url=url)
            if res:
                if res.verified:
                    return res
                invalid_candidate = invalid_candidate or res

    if invalid_candidate:
        return invalid_candidate

    return DateExtractionResult(verified=False, snippet="", reason="missing_date")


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


def load_known_entries(data_dir: Path) -> tuple[set[tuple[str, str]], set[str]]:
    """Return (known_(issuer_code, normalized_title)_keys, known_canonical_urls) across:
    1. All published CSVs in data/activities/*.csv
    2. data/pending_review.csv
    3. data/expired_seen.json
    """
    existing_titles: set[tuple[str, str]] = set()
    existing_urls: set[str] = set()

    activities_dir = data_dir / "activities"
    if activities_dir.exists():
        for csv_path in sorted(activities_dir.glob("*.csv")):
            with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
                for row in csv.DictReader(f):
                    code = row.get("issuer_code", "").strip()
                    title = row.get("title", "").strip()
                    url = row.get("source_url", "").strip()
                    if code and title:
                        existing_titles.add((code, normalize_title(title)))
                    if url:
                        existing_urls.add(canonicalize_url(url))

    pending_path = data_dir / "pending_review.csv"
    if pending_path.exists():
        with pending_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                code = row.get("issuer_code", "").strip()
                title = row.get("title", "").strip()
                url = row.get("source_url", "").strip()
                if code and title:
                    existing_titles.add((code, normalize_title(title)))
                if url:
                    existing_urls.add(canonicalize_url(url))

    expired_seen_path = data_dir / "expired_seen.json"
    if expired_seen_path.exists():
        try:
            seen_items = json.loads(expired_seen_path.read_text(encoding="utf-8"))
            for item in seen_items:
                code = str(item.get("issuer_code", "")).strip()
                title = str(item.get("title", "")).strip()
                url = str(item.get("source_url", "")).strip()
                if code and title:
                    existing_titles.add((code, normalize_title(title)))
                if url:
                    existing_urls.add(canonicalize_url(url))
        except Exception:  # noqa: BLE001
            pass

    return existing_titles, existing_urls


def load_previous_index_state(public_data_dir: Path) -> tuple[set[str], set[str]]:
    index_path = public_data_dir / "index.json"
    if not index_path.exists():
        return set(), set()
    try:
        items = json.loads(index_path.read_text(encoding="utf-8"))
        all_ids = {i["id"] for i in items}
        active_ids = {i["id"] for i in items if i.get("status") != "ended"}
        return all_ids, active_ids
    except Exception:  # noqa: BLE001
        return set(), set()


def _append_csv_rows(path: Path, fieldnames: list[str], rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    write_header = not path.exists() or path.stat().st_size == 0
    with path.open("a", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        if write_header:
            writer.writeheader()
        writer.writerows(rows)


def _append_expired_seen(path: Path, new_entries: list[dict[str, Any]]) -> None:
    if not new_entries:
        return
    existing: list[dict[str, Any]] = []
    if path.exists():
        try:
            existing = json.loads(path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            existing = []
    seen_urls = {canonicalize_url(str(i.get("source_url", ""))) for i in existing if i.get("source_url")}
    for entry in new_entries:
        curl = canonicalize_url(entry["source_url"])
        if curl not in seen_urls:
            existing.append(entry)
            seen_urls.add(curl)
    path.write_text(json.dumps(existing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


@dataclass
class DiscoveryResult:
    discovered: list[dict[str, Any]]
    pending_review: list[dict[str, Any]]
    expired_skipped: list[dict[str, Any]]
    checked_sources: int
    reachable_sources: int


def discover_new_promotions(
    skip_network: bool = False,
    *,
    now: Optional[datetime] = None,
    data_dir: Path = DATA_DIR,
    fetcher: Callable[[str], Optional[str]] = fetch_html,
    robots_checker: Callable[[str], bool] = allowed_by_robots,
    rate_limit_seconds: float = 3.0,
    max_candidates_per_bank: int = 8,
    max_published_per_bank: int = 3,
) -> DiscoveryResult:
    sources_path = data_dir / "sources.json"
    if skip_network or not sources_path.exists():
        return DiscoveryResult([], [], [], 0, 0)

    sources = json.loads(sources_path.read_text(encoding="utf-8"))
    existing_titles, existing_urls = load_known_entries(data_dir)
    current_now = now or datetime.now(TZ_CN)
    if current_now.tzinfo is None:
        current_now = current_now.replace(tzinfo=TZ_CN)
    today = current_now.date()
    today_str = today.isoformat()
    now_iso = current_now.isoformat(timespec="seconds")

    discovered: list[dict[str, Any]] = []
    pending_rows: list[dict[str, Any]] = []
    expired_skipped: list[dict[str, Any]] = []
    checked = 0
    reachable = 0
    last_host_ts: dict[str, float] = {}

    def _rate_limit(target_url: str) -> None:
        if rate_limit_seconds <= 0:
            return
        host = urllib.parse.urlparse(target_url).netloc
        prev_ts = last_host_ts.get(host, 0.0)
        elapsed = time.monotonic() - prev_ts
        if prev_ts > 0 and elapsed < rate_limit_seconds:
            time.sleep(rate_limit_seconds - elapsed)
        last_host_ts[host] = time.monotonic()

    for src in sources:
        url = src["url"]
        code = src["issuer_code"]

        checked += 1
        if not robots_checker(url):
            continue

        _rate_limit(url)
        html = fetcher(url)
        if not html:
            continue
        reachable += 1

        parser = AnchorParser()
        try:
            parser.feed(html)
        except Exception:  # noqa: BLE001
            continue

        candidates_checked = 0
        per_bank_published = 0
        for text, href in parser.links:
            if candidates_checked >= max_candidates_per_bank or per_bank_published >= max_published_per_bank:
                break
            if len(text) < 6 or len(text) > 64:
                continue
            if any(bad in text for bad in NOISE_KEYWORDS):
                continue
            if not any(kw in text for kw in PROMO_KEYWORDS):
                continue

            full_url = urllib.parse.urljoin(url, href)
            if not full_url.startswith(("http://", "https://")):
                continue
            canon_url = canonicalize_url(full_url)
            norm = normalize_title(text)

            # Deduplicate against published CSVs, pending review queue, and seen expired URLs
            if (code, norm) in existing_titles or canon_url in existing_urls:
                continue

            # Mark as seen in this run immediately to avoid duplicate links on the same list page
            existing_titles.add((code, norm))
            existing_urls.add(canon_url)
            candidates_checked += 1

            # Fetch detail page and verify REAL activity dates
            if not robots_checker(full_url):
                date_res = DateExtractionResult(verified=False, reason="detail_blocked_by_robots")
            else:
                _rate_limit(full_url)
                detail_html = fetcher(full_url)
                if not detail_html:
                    date_res = DateExtractionResult(verified=False, reason="detail_fetch_failed")
                else:
                    body_text = html_to_text(detail_html)
                    date_res = extract_activity_dates(text, body_text, today=today, url=full_url)

            short_hash = hashlib.sha1(f"{code}:{canon_url}".encode("utf-8")).hexdigest()[:6].upper()

            # Route 1: Date unverified / missing / fetch failed -> Pending Review Queue (NEVER published)
            if not date_res.verified or not date_res.start_date or not date_res.end_date:
                pending_rows.append(
                    {
                        "id": f"{code}-PEND-{current_now.strftime('%Y%m%d')}-{short_hash}",
                        "issuer_code": code,
                        "title": text,
                        "source_name": src["name"],
                        "source_url": full_url,
                        "discovered_at": now_iso,
                        "reason": date_res.reason or "missing_date",
                        "raw_date_snippet": date_res.snippet,
                        "extracted_start_date": date_res.start_date or "",
                        "extracted_end_date": date_res.end_date or "",
                        "review_status": "pending",
                    }
                )
                continue

            # Route 2: Verified real end_date < today -> Expired! NEVER publish as active or new!
            real_end = date.fromisoformat(date_res.end_date)
            if real_end < today:
                expired_skipped.append(
                    {
                        "issuer_code": code,
                        "title": text,
                        "source_name": src["name"],
                        "source_url": full_url,
                        "start_date": date_res.start_date,
                        "end_date": date_res.end_date,
                        "date_snippet": date_res.snippet,
                        "discovered_at": now_iso,
                    }
                )
                continue

            # Route 3: Verified real dates and still valid (end_date >= today) -> Publish to auto_discovered.csv
            types, btype = classify_activity_type(text)
            aid = f"{code}-AUTO-{current_now.strftime('%Y%m%d')}-{short_hash}"
            per_bank_published += 1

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
                    "start_date": date_res.start_date,
                    "end_date": date_res.end_date,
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
                    "limit_note": "自动巡检提取官方期限，详细名额及规则以银行官方公告为准",
                    "channel": "official_site|app",
                    "source_name": src["name"],
                    "source_url": full_url,
                    "source_published_at": today_str,
                    "confidence_level": "B",
                    "verified": "false",
                    "verified_at": "",
                    "tags": "每日自动发现|期限已核实",
                    "raw_text": (
                        f"[每日自动巡检抓取] 来源页面：{src['name']}，标题：{text}，"
                        f"提取期限：{date_res.start_date}~{date_res.end_date}（原文：{date_res.snippet}），链接：{full_url}"
                    ),
                    "created_at": now_iso,
                    "updated_at": now_iso,
                    "version": 1,
                }
            )

    _append_csv_rows(data_dir / "activities" / "auto_discovered.csv", CSV_COLUMNS, discovered)
    _append_csv_rows(data_dir / "pending_review.csv", PENDING_REVIEW_COLUMNS, pending_rows)
    _append_expired_seen(data_dir / "expired_seen.json", expired_skipped)

    return DiscoveryResult(
        discovered=discovered,
        pending_review=pending_rows,
        expired_skipped=expired_skipped,
        checked_sources=checked,
        reachable_sources=reachable,
    )


def run_sync(
    skip_network: bool = False,
    *,
    now: Optional[datetime] = None,
    data_dir: Path = DATA_DIR,
    public_data_dir: Path = PUBLIC_DATA_DIR,
    fetcher: Callable[[str], Optional[str]] = fetch_html,
    robots_checker: Callable[[str], bool] = allowed_by_robots,
    rate_limit_seconds: float = 3.0,
    quiet: bool = False,
) -> dict[str, Any]:
    current_now = now or datetime.now(TZ_CN)
    if current_now.tzinfo is None:
        current_now = current_now.replace(tzinfo=TZ_CN)
    now_iso = current_now.isoformat(timespec="seconds")

    prev_all_ids, prev_active_ids = load_previous_index_state(public_data_dir)

    result = discover_new_promotions(
        skip_network=skip_network,
        now=current_now,
        data_dir=data_dir,
        fetcher=fetcher,
        robots_checker=robots_checker,
        rate_limit_seconds=rate_limit_seconds,
    )

    # First build to refresh statuses against today's date
    build(now=current_now, data_dir=data_dir, public_data_dir=public_data_dir, quiet=quiet)

    # Compare before vs after to identify genuinely newly added (non-ended) & newly offlined activities
    new_index = json.loads((public_data_dir / "index.json").read_text(encoding="utf-8"))
    curr_active_ids = {i["id"] for i in new_index if i.get("status") != "ended"}
    curr_ended_ids = {i["id"] for i in new_index if i.get("status") == "ended"}
    curr_new_ids = sorted(i["id"] for i in new_index if i.get("is_new") and i.get("status") != "ended")

    # On incremental runs (prev_all_ids exists), report ONLY IDs newly added in this run (empty on zero-new runs!)
    if prev_all_ids:
        newly_added_ids = sorted(curr_active_ids - prev_all_ids)
    else:
        newly_added_ids = curr_new_ids
    newly_offline_ids = sorted(prev_active_ids & curr_ended_ids)

    pending_total = count_pending_review(data_dir / "pending_review.csv")

    sync_record: dict[str, Any] = {
        "last_run_at": now_iso,
        "newly_added_ids": newly_added_ids,
        "newly_offline_ids": newly_offline_ids,
        "total_offline_count": len(curr_ended_ids),
        "checked_sources": result.checked_sources,
        "reachable_sources": result.reachable_sources,
        "auto_discovered_count": len(result.discovered),
        "pending_review_added_count": len(result.pending_review),
        "pending_review_count": pending_total,
        "expired_skipped_count": len(result.expired_skipped),
    }

    sync_log_path = data_dir / "sync_log.json"
    history: list[dict[str, Any]] = []
    if sync_log_path.exists():
        try:
            history = json.loads(sync_log_path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            history = []

    history.insert(0, sync_record)
    history = history[:30]
    sync_log_path.write_text(json.dumps(history, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Rebuild manifest with fresh sync summary & sync_log.json
    build(
        sync_summary=sync_record,
        now=current_now,
        data_dir=data_dir,
        public_data_dir=public_data_dir,
        quiet=quiet,
    )

    if not quiet:
        print(
            f"Daily sync complete at {now_iso}: checked={result.checked_sources}, "
            f"reachable={result.reachable_sources}, auto_discovered={len(result.discovered)}, "
            f"pending_review_added={len(result.pending_review)} (total={pending_total}), "
            f"expired_skipped={len(result.expired_skipped)}, "
            f"newly_added={len(newly_added_ids)}, newly_offline={len(newly_offline_ids)}, "
            f"total_offline={len(curr_ended_ids)}"
        )

    return sync_record


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Daily credit card promotion sync task")
    parser.add_argument(
        "--skip-network",
        action="store_true",
        help="Skip fetching external bank pages (only run expiration offline check and rebuild)",
    )
    args = parser.parse_args()
    run_sync(skip_network=args.skip_network)
