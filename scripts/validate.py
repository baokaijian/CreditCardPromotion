#!/usr/bin/env python3
"""Validate generated public/data/* artifacts against Pydantic schemas and quality gates."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from build_data import ActivityModel, PUBLIC_ACTS_DIR, PUBLIC_DATA_DIR


def main() -> int:
    manifest_path = PUBLIC_DATA_DIR / "manifest.json"
    index_path = PUBLIC_DATA_DIR / "index.json"
    banks_path = PUBLIC_DATA_DIR / "banks.json"
    dict_path = PUBLIC_DATA_DIR / "dict.json"

    for p in (manifest_path, index_path, banks_path, dict_path):
        if not p.exists():
            print(f"ERROR: Missing required file {p}")
            return 1

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    index_items = json.loads(index_path.read_text(encoding="utf-8"))
    banks = json.loads(banks_path.read_text(encoding="utf-8"))
    bank_codes = {b["code"] for b in banks}

    shard_activities: list[ActivityModel] = []
    seen_ids: set[str] = set()

    for code in manifest.get("shards", []):
        shard_path = PUBLIC_ACTS_DIR / f"{code}.json"
        if not shard_path.exists():
            print(f"ERROR: Missing shard {shard_path}")
            return 1
        raw_list = json.loads(shard_path.read_text(encoding="utf-8"))
        for item in raw_list:
            act = ActivityModel.model_validate(item)
            if act.issuer_code not in bank_codes:
                print(f"ERROR: Activity {act.id} references unknown bank {act.issuer_code}")
                return 1
            if act.id in seen_ids:
                print(f"ERROR: Duplicate activity ID {act.id}")
                return 1
            if not act.sources or not act.sources[0].url:
                print(f"ERROR: Activity {act.id} missing source URL")
                return 1
            seen_ids.add(act.id)
            shard_activities.append(act)

    if len(shard_activities) != len(index_items):
        print(
            f"ERROR: Count mismatch between shards ({len(shard_activities)}) and index ({len(index_items)})"
        )
        return 1

    if len(shard_activities) != manifest.get("total_activities"):
        print(
            f"ERROR: Count mismatch between shards ({len(shard_activities)}) and manifest ({manifest.get('total_activities')})"
        )
        return 1

    print(
        f"Validation OK: {len(shard_activities)} activities, {len(manifest['shards'])} shards, "
        f"version={manifest['version']}, mock={manifest['mock']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
