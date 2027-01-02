#!/usr/bin/env python3
"""Acceptance Tests (APT) for scripts/daily_sync.py, scripts/build_data.py, and scripts/validate.py.

Covers all 5 required acceptance scenarios:
1. 过期活动 (Expired activities — newly crawled expired promos blocked; existing expired promos offlined)
2. 真实跨年活动 (Real cross-year activities — exact start/end extracted and published)
3. 日期缺失 / 未核实 (Missing/unverified dates or fetch failure — isolated in pending_review.csv, never published)
4. 重复抓取 (Duplicate crawl — idempotent across active, expired, pending, and URL/title variants)
5. 零新增 (Zero-new run — clean execution, newly_added_ids == [], existing data preserved)
"""

from __future__ import annotations

import csv
import json
import shutil
import sys
import tempfile
import unittest
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from build_data import CSV_COLUMNS, TZ_CN, build  # noqa: E402
from daily_sync import extract_activity_dates, run_sync  # noqa: E402
from validate import validate_artifacts  # noqa: E402


def _make_baseline_row(
    aid: str,
    issuer_code: str,
    title: str,
    start_date: str,
    end_date: str,
    source_url: str,
    created_at: str = "2026-12-20T10:00:00+08:00",
) -> dict[str, str]:
    return {
        "id": aid,
        "issuer_code": issuer_code,
        "title": title,
        "title_raw": title,
        "activity_types": "cashback",
        "card_products": "本行个人信用卡",
        "card_brands": "银联",
        "target_audience": "持卡人",
        "area_scope": "national",
        "area_codes": "",
        "exclude_area_codes": "",
        "start_date": start_date,
        "end_date": end_date,
        "is_long_term": "false",
        "summary": f"{title} 活动摘要",
        "benefit_type": "cashback",
        "cashback_rate": "1",
        "discount_rate": "",
        "cap_amount": "50",
        "cap_period": "per_month",
        "threshold_amount": "100",
        "points_multiplier": "",
        "installment_fee_rate": "",
        "gift_value_est": "",
        "threshold_json": "",
        "participate_steps": "官方App报名参与",
        "limit_note": "以银行官方公告为准",
        "channel": "official_site|app",
        "source_name": "银行官网",
        "source_url": source_url,
        "source_published_at": start_date,
        "confidence_level": "A",
        "verified": "true",
        "verified_at": start_date,
        "tags": "官方活动",
        "raw_text": title,
        "created_at": created_at,
        "updated_at": created_at,
        "version": "1",
    }


class DailySyncAPTTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = Path(tempfile.mkdtemp(prefix="cc_promo_apt_"))
        self.data_dir = self.tmpdir / "data"
        self.acts_dir = self.data_dir / "activities"
        self.public_dir = self.tmpdir / "public" / "data"
        self.acts_dir.mkdir(parents=True, exist_ok=True)
        self.public_dir.mkdir(parents=True, exist_ok=True)

        shutil.copy2(ROOT / "data" / "banks.json", self.data_dir / "banks.json")
        shutil.copy2(ROOT / "data" / "dict.json", self.data_dir / "dict.json")

        self._write_sources(
            [
                {
                    "issuer_code": "CIB",
                    "name": "兴业银行信用卡活动页",
                    "url": "https://creditcard.cib.com.cn/promotion/national/index.html",
                    "area_scope": "national",
                    "area_codes": [],
                }
            ]
        )
        self._write_real_activities(
            [
                _make_baseline_row(
                    "CIB-BASE-001",
                    "CIB",
                    "兴业达标笔笔返（2026年度）",
                    "2026-01-01",
                    "2026-12-31",
                    "https://creditcard.cib.com.cn/promotion/national/base2026.html",
                ),
                _make_baseline_row(
                    "CIB-BASE-002",
                    "CIB",
                    "兴业2027年Q1笔笔返刷卡金",
                    "2027-01-01",
                    "2027-03-31",
                    "https://creditcard.cib.com.cn/promotion/national/base2027.html",
                ),
            ]
        )

    def tearDown(self) -> None:
        shutil.rmtree(self.tmpdir, ignore_errors=True)

    def _write_sources(self, sources: list[dict]) -> None:
        (self.data_dir / "sources.json").write_text(
            json.dumps(sources, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def _write_real_activities(self, rows: list[dict[str, str]]) -> None:
        path = self.acts_dir / "real_activities.csv"
        with path.open("w", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=CSV_COLUMNS)
            writer.writeheader()
            writer.writerows(rows)

    def _read_csv(self, path: Path) -> list[dict[str, str]]:
        if not path.exists():
            return []
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f))

    def _read_index(self) -> list[dict]:
        return json.loads((self.public_dir / "index.json").read_text(encoding="utf-8"))

    # ------------------------------------------------------------------
    # Scenario 1: 过期活动
    # ------------------------------------------------------------------
    def test_apt_1_expired_activities_blocked_and_offlined(self) -> None:
        # Build previous state on 2026-12-31 when CIB-BASE-001 was still active
        build(
            now=datetime(2026, 12, 31, 10, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            quiet=True,
        )
        prev_index = {i["id"]: i for i in self._read_index()}
        self.assertEqual(prev_index["CIB-BASE-001"]["status"], "ending_soon")

        # Reproduce the exact 4 real CIB expired URLs + tricky 活动对象 cross-year page
        list_html = """
        <html><body>
          <a href="/promotion/national/20250916.html">6积分消费返现（月刷月有礼）</a>
          <a href="/promotion/national/20250916_1.html">6积分消费返现（周周有"金"喜）</a>
          <a href="/promotion/national/20251231.html">“兴悦翱翔，积分加码限时享”活动</a>
          <a href="/promotion/national/20260930.html">2026年兴业银行信用卡抖音支付多笔立减活动（10-12月）</a>
          <a href="/promotion/national/20260928.html">6积分月刷月有礼【新户活动】</a>
        </body></html>
        """
        pages = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": list_html,
            "https://creditcard.cib.com.cn/promotion/national/20250916.html": (
                "<html><body><p>一、活动时间：2025年9月1日至2026年6月30日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20250916_1.html": (
                "<html><body><p>活动时间：2025年9月1日起至2026年7月5日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20251231.html": (
                "<html><body><p>活动开展时间：2026年1月1日-2026年7月31日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20260930.html": (
                "<html><body><p>活动期间：2026年10月1日00:00:00至2026年12月31日23:59:59</p></body></html>"
            ),
            # Tricky page: 活动时间 expired 2026-12-31, while 活动对象 mentions 2027-03-31
            "https://creditcard.cib.com.cn/promotion/national/20260928.html": (
                "<html><body>"
                "<p>一、活动开展时间：2026年10月1日至2026年12月31日</p>"
                "<p>二、活动对象：2026年4月1日至2027年3月31日核发新户</p>"
                "</body></html>"
            ),
        }

        sync_time = datetime(2027, 1, 2, 12, 0, 0, tzinfo=TZ_CN)
        sync_rec = run_sync(
            skip_network=False,
            now=sync_time,
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=lambda u: pages.get(u),
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )

        # None of the 5 expired activities may enter auto_discovered.csv or active/new index
        self.assertEqual(sync_rec["auto_discovered_count"], 0)
        self.assertEqual(sync_rec["pending_review_added_count"], 0)
        self.assertEqual(sync_rec["expired_skipped_count"], 5)
        self.assertEqual(sync_rec["newly_added_ids"], [])
        self.assertEqual(sync_rec["newly_offline_ids"], ["CIB-BASE-001"])

        auto_rows = self._read_csv(self.acts_dir / "auto_discovered.csv")
        self.assertEqual(len(auto_rows), 0)

        expired_seen = json.loads((self.data_dir / "expired_seen.json").read_text(encoding="utf-8"))
        self.assertEqual(len(expired_seen), 5)
        end_by_url = {e["source_url"]: e["end_date"] for e in expired_seen}
        self.assertEqual(end_by_url["https://creditcard.cib.com.cn/promotion/national/20250916.html"], "2026-06-30")
        self.assertEqual(end_by_url["https://creditcard.cib.com.cn/promotion/national/20250916_1.html"], "2026-07-05")
        self.assertEqual(end_by_url["https://creditcard.cib.com.cn/promotion/national/20251231.html"], "2026-07-31")
        self.assertEqual(end_by_url["https://creditcard.cib.com.cn/promotion/national/20260930.html"], "2026-12-31")
        self.assertEqual(end_by_url["https://creditcard.cib.com.cn/promotion/national/20260928.html"], "2026-12-31")

        # Previously active expired item must now be ended and NOT is_new
        curr_index = {i["id"]: i for i in self._read_index()}
        self.assertEqual(curr_index["CIB-BASE-001"]["status"], "ended")
        self.assertFalse(curr_index["CIB-BASE-001"]["is_new"])

        errors = validate_artifacts(self.public_dir, self.data_dir, as_of_date=date(2027, 1, 2), quiet=True)
        self.assertEqual(errors, [])

    # ------------------------------------------------------------------
    # Scenario 2: 真实跨年活动
    # ------------------------------------------------------------------
    def test_apt_2_real_cross_year_activities_admitted(self) -> None:
        build(
            now=datetime(2027, 1, 1, 10, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            quiet=True,
        )

        list_html = """
        <html><body>
          <a href="/promotion/national/20260413.html">2026年4月-2027年3月新户有礼活动细则</a>
          <a href="/promotion/national/20261015.html">跨年境外消费返现立减活动</a>
          <a href="/promotion/national/20261101.html">冬春商旅多倍积分活动</a>
        </body></html>
        """
        pages = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": list_html,
            "https://creditcard.cib.com.cn/promotion/national/20260413.html": (
                "<html><body><p>一、活动时间：2026年4月1日至2027年3月31日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20261015.html": (
                "<html><body><p>活动期限：2026.10.15 00:00:00 - 2027.03.31 23:59:59</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20261101.html": (
                "<html><body><p>活动期间：2026年11月1日至次年2月28日</p></body></html>"
            ),
        }

        sync_time = datetime(2027, 1, 2, 12, 0, 0, tzinfo=TZ_CN)
        sync_rec = run_sync(
            skip_network=False,
            now=sync_time,
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=lambda u: pages.get(u),
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )

        self.assertEqual(sync_rec["auto_discovered_count"], 3)
        self.assertEqual(sync_rec["pending_review_added_count"], 0)
        self.assertEqual(sync_rec["expired_skipped_count"], 0)
        self.assertEqual(len(sync_rec["newly_added_ids"]), 3)

        auto_rows = self._read_csv(self.acts_dir / "auto_discovered.csv")
        self.assertEqual(len(auto_rows), 3)
        dates_by_url = {r["source_url"]: (r["start_date"], r["end_date"]) for r in auto_rows}
        self.assertEqual(
            dates_by_url["https://creditcard.cib.com.cn/promotion/national/20260413.html"],
            ("2026-04-01", "2027-03-31"),
        )
        self.assertEqual(
            dates_by_url["https://creditcard.cib.com.cn/promotion/national/20261015.html"],
            ("2026-10-15", "2027-03-31"),
        )
        self.assertEqual(
            dates_by_url["https://creditcard.cib.com.cn/promotion/national/20261101.html"],
            ("2026-11-01", "2027-02-28"),
        )

        index_by_url = {i["primary_source_url"]: i for i in self._read_index()}
        for url in dates_by_url:
            item = index_by_url[url]
            self.assertEqual(item["status"], "active")
            self.assertTrue(item["is_new"])

        errors = validate_artifacts(self.public_dir, self.data_dir, as_of_date=date(2027, 1, 2), quiet=True)
        self.assertEqual(errors, [])

    # ------------------------------------------------------------------
    # Scenario 3: 日期缺失 / 未核实 -> 待复核区隔离
    # ------------------------------------------------------------------
    def test_apt_3_missing_or_unverified_dates_routed_to_pending_review(self) -> None:
        build(
            now=datetime(2027, 1, 1, 10, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            quiet=True,
        )

        list_html = """
        <html><body>
          <a href="/promotion/national/nodate1.html">兴业周末餐饮立减优惠活动</a>
          <a href="/promotion/national/nodate2.html">兴业高端卡贵宾厅长期有礼</a>
          <a href="/promotion/national/baddate.html">兴业日期倒置异常立减活动</a>
          <a href="/promotion/national/fetchfail.html">兴业无法打开详情页的返现活动</a>
        </body></html>
        """
        pages = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": list_html,
            "https://creditcard.cib.com.cn/promotion/national/nodate1.html": (
                "<html><body><p>活动时间：具体活动时间以兴业生活App页面展示为准，先到先得。</p>"
                "<footer>版权所有 © 2026 兴业银行</footer></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/nodate2.html": (
                "<html><body><p>活动时间：长期有效，具体终止日期另行通知。</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/baddate.html": (
                "<html><body><p>活动时间：2026年12月31日至2026年1月1日</p></body></html>"
            ),
            # fetchfail.html intentionally absent -> fetcher returns None
        }

        sync_time = datetime(2027, 1, 2, 12, 0, 0, tzinfo=TZ_CN)
        sync_rec = run_sync(
            skip_network=False,
            now=sync_time,
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=lambda u: pages.get(u),
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )

        # NONE may enter auto_discovered.csv or published index.json
        self.assertEqual(sync_rec["auto_discovered_count"], 0)
        self.assertEqual(sync_rec["newly_added_ids"], [])
        self.assertEqual(sync_rec["pending_review_added_count"], 4)
        self.assertEqual(sync_rec["pending_review_count"], 4)
        self.assertEqual(len(self._read_csv(self.acts_dir / "auto_discovered.csv")), 0)

        published_urls = {i["primary_source_url"] for i in self._read_index()}
        for bad_slug in ("nodate1.html", "nodate2.html", "baddate.html", "fetchfail.html"):
            self.assertNotIn(
                f"https://creditcard.cib.com.cn/promotion/national/{bad_slug}",
                published_urls,
            )

        # ALL 4 must reside in data/pending_review.csv with accurate reasons
        pending_rows = self._read_csv(self.data_dir / "pending_review.csv")
        self.assertEqual(len(pending_rows), 4)
        reasons_by_url = {r["source_url"]: r["reason"] for r in pending_rows}
        self.assertEqual(
            reasons_by_url["https://creditcard.cib.com.cn/promotion/national/nodate1.html"],
            "missing_date",
        )
        self.assertEqual(
            reasons_by_url["https://creditcard.cib.com.cn/promotion/national/nodate2.html"],
            "missing_date",
        )
        self.assertEqual(
            reasons_by_url["https://creditcard.cib.com.cn/promotion/national/baddate.html"],
            "invalid_date_range",
        )
        self.assertEqual(
            reasons_by_url["https://creditcard.cib.com.cn/promotion/national/fetchfail.html"],
            "detail_fetch_failed",
        )

        manifest = json.loads((self.public_dir / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(manifest["pending_review_count"], 4)

        errors = validate_artifacts(self.public_dir, self.data_dir, as_of_date=date(2027, 1, 2), quiet=True)
        self.assertEqual(errors, [])

    # ------------------------------------------------------------------
    # Scenario 4: 重复抓取幂等性
    # ------------------------------------------------------------------
    def test_apt_4_duplicate_crawl_is_idempotent(self) -> None:
        build(
            now=datetime(2027, 1, 1, 10, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            quiet=True,
        )

        list_html = """
        <html><body>
          <a href="/promotion/national/base2027.html">兴业2027年Q1笔笔返刷卡金</a>
          <a href="/promotion/national/base2027.html#top">兴业2027年Q1笔笔返刷卡金（专题版）</a>
          <a href="/promotion/national/20260413.html">2026年4月-2027年3月新户有礼活动细则</a>
          <a href="/promotion/national/20260413.html#dup">2026年4月-2027年3月新户有礼活动细则</a>
          <a href="/promotion/national/20250916.html">6积分消费返现（月刷月有礼）</a>
          <a href="/promotion/national/nodate.html">兴业无明确日期餐饮立减活动</a>
        </body></html>
        """
        pages = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": list_html,
            "https://creditcard.cib.com.cn/promotion/national/20260413.html": (
                "<html><body><p>活动时间：2026年4月1日至2027年3月31日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/20250916.html": (
                "<html><body><p>活动时间：2025年9月1日至2026年6月30日</p></body></html>"
            ),
            "https://creditcard.cib.com.cn/promotion/national/nodate.html": (
                "<html><body><p>活动时间详见手机银行页面</p></body></html>"
            ),
        }

        fetched_urls: list[str] = []

        def tracking_fetcher(u: str) -> str | None:
            fetched_urls.append(u)
            return pages.get(u)

        # First crawl on 2027-01-02
        rec1 = run_sync(
            skip_network=False,
            now=datetime(2027, 1, 2, 12, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=tracking_fetcher,
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )
        self.assertEqual(rec1["auto_discovered_count"], 1)
        self.assertEqual(rec1["pending_review_added_count"], 1)
        self.assertEqual(rec1["expired_skipped_count"], 1)
        self.assertEqual(len(rec1["newly_added_ids"]), 1)

        # Second crawl on 2027-01-03 with exact same links
        fetched_urls.clear()
        rec2 = run_sync(
            skip_network=False,
            now=datetime(2027, 1, 3, 12, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=tracking_fetcher,
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )

        # Only the list page should be fetched on re-crawl; zero detail fetches, zero duplicates!
        self.assertEqual(fetched_urls, ["https://creditcard.cib.com.cn/promotion/national/index.html"])
        self.assertEqual(rec2["auto_discovered_count"], 0)
        self.assertEqual(rec2["pending_review_added_count"], 0)
        self.assertEqual(rec2["expired_skipped_count"], 0)
        self.assertEqual(rec2["newly_added_ids"], [])
        self.assertEqual(len(self._read_csv(self.acts_dir / "auto_discovered.csv")), 1)
        self.assertEqual(len(self._read_csv(self.data_dir / "pending_review.csv")), 1)
        self.assertEqual(len(json.loads((self.data_dir / "expired_seen.json").read_text(encoding="utf-8"))), 1)

        errors = validate_artifacts(self.public_dir, self.data_dir, as_of_date=date(2027, 1, 3), quiet=True)
        self.assertEqual(errors, [])

    # ------------------------------------------------------------------
    # Scenario 5: 零新增
    # ------------------------------------------------------------------
    def test_apt_5_zero_new_run_reports_empty_newly_added(self) -> None:
        # Day 1 adds 1 real active cross-year activity
        pages_day1 = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": (
                '<a href="/promotion/national/20260413.html">2026年4月-2027年3月新户有礼活动细则</a>'
            ),
            "https://creditcard.cib.com.cn/promotion/national/20260413.html": (
                "<p>活动时间：2026年4月1日至2027年3月31日</p>"
            ),
        }
        build(
            now=datetime(2027, 1, 1, 10, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            quiet=True,
        )
        rec1 = run_sync(
            skip_network=False,
            now=datetime(2027, 1, 2, 12, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=lambda u: pages_day1.get(u),
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )
        self.assertEqual(len(rec1["newly_added_ids"]), 1)
        count_after_day1 = len(self._read_index())

        # Day 2 (still within 3-day is_new window): bank page has zero promo links
        pages_day2 = {
            "https://creditcard.cib.com.cn/promotion/national/index.html": (
                '<html><body><a href="/about.html">关于我们隐私协议公告</a></body></html>'
            ),
        }
        rec2 = run_sync(
            skip_network=False,
            now=datetime(2027, 1, 3, 12, 0, 0, tzinfo=TZ_CN),
            data_dir=self.data_dir,
            public_data_dir=self.public_dir,
            fetcher=lambda u: pages_day2.get(u),
            robots_checker=lambda _: True,
            rate_limit_seconds=0.0,
            quiet=True,
        )

        self.assertEqual(rec2["checked_sources"], 1)
        self.assertEqual(rec2["reachable_sources"], 1)
        self.assertEqual(rec2["auto_discovered_count"], 0)
        self.assertEqual(rec2["pending_review_added_count"], 0)
        self.assertEqual(rec2["expired_skipped_count"], 0)
        # Critical: zero-new run MUST report empty newly_added_ids (not stale 3-day is_new IDs)
        self.assertEqual(rec2["newly_added_ids"], [])
        self.assertEqual(rec2["newly_offline_ids"], [])
        self.assertEqual(len(self._read_index()), count_after_day1)

        manifest = json.loads((self.public_dir / "manifest.json").read_text(encoding="utf-8"))
        # 3-day banner still shows Day 1's active item as recent new, while daily_sync.newly_added_ids is empty
        self.assertEqual(manifest["new_activities_count"], 1)
        self.assertEqual(manifest["daily_sync"]["newly_added_ids"], [])

        errors = validate_artifacts(self.public_dir, self.data_dir, as_of_date=date(2027, 1, 3), quiet=True)
        self.assertEqual(errors, [])

    # ------------------------------------------------------------------
    # Extra unit checks for date extraction edge cases
    # ------------------------------------------------------------------
    def test_extract_activity_dates_formats(self) -> None:
        today = date(2027, 1, 2)

        # Open-start with explicit end + URL date
        r1 = extract_activity_dates(
            "兴业消费立减",
            "活动时间：即日起至2027年3月31日",
            today=today,
            url="https://creditcard.cib.com.cn/promotion/national/20261215.html",
        )
        self.assertTrue(r1.verified)
        self.assertEqual((r1.start_date, r1.end_date), ("2026-12-15", "2027-03-31"))

        # Title year + parenthetical month range
        r2 = extract_activity_dates(
            "2026年兴业银行信用卡抖音支付多笔立减活动（10-12月）",
            "本活动面向兴业银行信用卡持卡人。",
            today=today,
        )
        self.assertTrue(r2.verified)
        self.assertEqual((r2.start_date, r2.end_date), ("2026-10-01", "2026-12-31"))

        # Cross-year month range in title
        r3 = extract_activity_dates(
            "2026年4月-2027年3月新户有礼活动细则",
            "详情见兴业生活App。",
            today=today,
        )
        self.assertTrue(r3.verified)
        self.assertEqual((r3.start_date, r3.end_date), ("2026-04-01", "2027-03-31"))

        # Impossible calendar date rejected
        r4 = extract_activity_dates(
            "异常日期活动",
            "活动时间：2026年2月30日至2026年6月30日",
            today=today,
        )
        self.assertFalse(r4.verified)
        self.assertEqual(r4.reason, "invalid_calendar_date")


if __name__ == "__main__":
    unittest.main()
