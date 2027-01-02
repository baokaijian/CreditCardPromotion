#!/usr/bin/env python3
"""Validate generated public/data/* artifacts against Pydantic schemas and data quality gates."""

from __future__ import annotations

import csv
import json
import sys
from datetime import date
from pathlib import Path
from typing import Optional

from build_data import ActivityModel, CommunityActivityModel, DATA_DIR, PUBLIC_DATA_DIR


def validate_artifacts(
    public_data_dir: Path = PUBLIC_DATA_DIR,
    data_dir: Path = DATA_DIR,
    *,
    as_of_date: Optional[date] = None,
    quiet: bool = False,
) -> list[str]:
    errors: list[str] = []
    manifest_path = public_data_dir / "manifest.json"
    index_path = public_data_dir / "index.json"
    banks_path = public_data_dir / "banks.json"
    dict_path = public_data_dir / "dict.json"
    public_acts_dir = public_data_dir / "activities"

    for p in (manifest_path, index_path, banks_path, dict_path):
        if not p.exists():
            errors.append(f"Missing required file {p}")
            return errors

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    index_items = json.loads(index_path.read_text(encoding="utf-8"))
    banks = json.loads(banks_path.read_text(encoding="utf-8"))
    bank_codes = {b["code"] for b in banks}

    check_date = as_of_date or date.fromisoformat(manifest["generated_at"][:10])

    shard_activities: list[ActivityModel] = []
    seen_ids: set[str] = set()
    by_id: dict[str, ActivityModel] = {}

    for code in manifest.get("shards", []):
        shard_path = public_acts_dir / f"{code}.json"
        if not shard_path.exists():
            errors.append(f"Missing shard {shard_path}")
            continue
        raw_list = json.loads(shard_path.read_text(encoding="utf-8"))
        for item in raw_list:
            try:
                act = ActivityModel.model_validate(item)
            except Exception as exc:  # noqa: BLE001
                errors.append(f"Schema validation failed for {item.get('id', '?')}: {exc}")
                continue
            if act.issuer_code not in bank_codes:
                errors.append(f"Activity {act.id} references unknown bank {act.issuer_code}")
            if act.id in seen_ids:
                errors.append(f"Duplicate activity ID {act.id}")
            if not act.sources or not act.sources[0].url:
                errors.append(f"Activity {act.id} missing source URL")
            if "日期未核实" in act.tags:
                errors.append(f"Activity {act.id} has unverified date tag in published output")

            # Strict expiration quality gate: expired activities must NEVER be active or is_new
            if not act.is_long_term and date.fromisoformat(act.end_date) < check_date:
                if act.status != "ended":
                    errors.append(
                        f"Expired activity {act.id} (end_date={act.end_date} < {check_date}) "
                        f"has invalid status={act.status}"
                    )
                if act.is_new:
                    errors.append(
                        f"Expired activity {act.id} (end_date={act.end_date} < {check_date}) "
                        f"must not have is_new=True"
                    )

            seen_ids.add(act.id)
            by_id[act.id] = act
            shard_activities.append(act)

    if len(shard_activities) != len(index_items):
        errors.append(
            f"Count mismatch between shards ({len(shard_activities)}) and index ({len(index_items)})"
        )

    if len(shard_activities) != manifest.get("total_activities"):
        errors.append(
            f"Count mismatch between shards ({len(shard_activities)}) and manifest ({manifest.get('total_activities')})"
        )

    # Verify daily_sync.newly_added_ids contains no ended activities
    daily_sync = manifest.get("daily_sync") or {}
    for aid in daily_sync.get("newly_added_ids", []):
        act = by_id.get(aid)
        if act and act.status == "ended":
            errors.append(f"daily_sync.newly_added_ids contains ended activity {aid}")

    # Verify pending_review.csv URLs do not leak into active recommendations
    pending_path = data_dir / "pending_review.csv"
    if pending_path.exists():
        active_urls = {a.sources[0].url.rstrip("/") for a in shard_activities if a.status != "ended"}
        with pending_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                if (row.get("review_status") or "pending").strip().lower() != "pending":
                    continue
                purl = (row.get("source_url") or "").strip().rstrip("/")
                if purl and purl in active_urls:
                    errors.append(f"Pending review URL leaked into active recommendations: {purl}")

    # Validate separated community reference dataset (public/data/community.json) if present
    community_path = public_data_dir / "community.json"
    if community_path.exists():
        raw_comm = json.loads(community_path.read_text(encoding="utf-8"))
        seen_comm_ids: set[str] = set()
        for item in raw_comm:
            try:
                comm = CommunityActivityModel.model_validate(item)
            except Exception as exc:  # noqa: BLE001
                errors.append(f"Community schema validation failed for {item.get('id', '?')}: {exc}")
                continue
            if comm.issuer_code not in bank_codes:
                errors.append(f"Community item {comm.id} references unknown bank {comm.issuer_code}")
            if comm.id in seen_comm_ids:
                errors.append(f"Duplicate community ID {comm.id}")
            if comm.id in seen_ids:
                errors.append(f"Community ID {comm.id} collides with official activity ID")
            if not comm.is_long_term and date.fromisoformat(comm.end_date) < check_date and comm.status != "ended":
                errors.append(
                    f"Expired community item {comm.id} (end_date={comm.end_date} < {check_date}) "
                    f"has invalid status={comm.status}"
                )
            seen_comm_ids.add(comm.id)

    if not errors and not quiet:
        print(
            f"Validation OK: {len(shard_activities)} activities, {len(manifest['shards'])} shards, "
            f"version={manifest['version']}, mock={manifest['mock']}, "
            f"pending_review={manifest.get('pending_review_count', 0)}, "
            f"community={manifest.get('community_activities_count', 0)}/{manifest.get('community_total_count', 0)}"
        )
    return errors


def main() -> int:
    errors = validate_artifacts()
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
