#!/usr/bin/env python3
"""Refresh the Landscape CSV from OpenDigger's public Global OpenRank exports."""

import argparse
import csv
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from io import TextIOWrapper
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


CSV_PATH = Path(__file__).resolve().parents[1] / "data/agentic-ai-projects.csv"
BASE = "https://oss.open-digger.cn"
MONTH_KEY = re.compile(r"\d{4}-(0[1-9]|1[0-2])")
ANCHORS = ("openai/codex", "vllm-project/vllm")


def fetch_openrank(repo):
    url = f"{BASE}/github/{quote(repo, safe='/')}/openrank.json"
    request = Request(url, headers={"User-Agent": "agentic-ai-landscape-openrank"})
    for attempt in range(3):
        try:
            with urlopen(request, timeout=20) as response:
                data = json.load(response)
            if not isinstance(data, dict):
                raise ValueError(f"Invalid OpenRank export for {repo}")
            return {
                month: value
                for month, value in data.items()
                if MONTH_KEY.fullmatch(month) and type(value) in (int, float)
            }
        except HTTPError as error:
            if error.code == 404:
                return {}
            if error.code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                raise RuntimeError(f"{repo}: HTTP {error.code}") from error
        except (TimeoutError, URLError):
            if attempt == 2:
                raise
        time.sleep(2**attempt)


def exported_repos(repo_ids):
    repos = {}
    with urlopen(f"{BASE}/repo_list.csv", timeout=30) as response:
        reader = csv.DictReader(TextIOWrapper(response, encoding="utf-8", newline=""))
        for row in reader:
            if row["platform"].lower() != "github" or row["id"] not in repo_ids:
                continue
            name = row["repo_name"]
            previous = repos.setdefault(row["id"], name)
            if previous.lower() != name.lower():
                raise ValueError(f"Conflicting OpenDigger paths for GitHub repo {row['id']}")
    return repos


def trailing_months(month):
    year, month_number = map(int, month.split("-"))
    index = year * 12 + month_number - 1
    return [f"{i // 12:04d}-{i % 12 + 1:02d}" for i in range(index - 11, index + 1)]


def month_suffix(month):
    return month[2:].replace("-", "")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--month", help="Published target month (YYYY-MM)")
    parser.add_argument("--csv", type=Path, default=CSV_PATH, help="Landscape CSV to update")
    args = parser.parse_args()

    this_month = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m")
    with ThreadPoolExecutor(max_workers=8) as executor:
        anchor_data = list(executor.map(fetch_openrank, ANCHORS))
        published = set.intersection(*(set(data) for data in anchor_data))
        published = {month for month in published if month < this_month}
        month = args.month or max(published, default="")
        if month not in published:
            raise SystemExit(f"OpenDigger has not published a common complete month: {month}")

        with args.csv.open(newline="", encoding="utf-8") as handle:
            reader = csv.DictReader(handle)
            fields = list(reader.fieldnames or [])
            rows = list(reader)
            line_ending = "\r\n" if handle.newlines == "\r\n" else "\n"
        repos = [row["repo_name"].lower() for row in rows]
        ids = [row["repo_id"] for row in rows]
        if not rows or len(set(repos)) != len(rows) or len(set(ids)) != len(rows):
            raise SystemExit("Expected a nonempty CSV with unique repository names and IDs.")

        index = exported_repos(set(ids))
        exports = dict(zip(ANCHORS, anchor_data))
        pending = [name for name in index.values() if name.lower() not in exports]
        exports.update(zip(map(str.lower, pending), executor.map(fetch_openrank, pending)))

    months = trailing_months(month)
    score_field = f"openrank_{month_suffix(month)}"
    trend_field = f"openrank_trend_{month_suffix(months[0])}_{month_suffix(month)}"
    fields.extend(field for field in (score_field, trend_field) if field not in fields)

    covered = selected_covered = selected = 0
    for row in rows:
        export_name = index.get(row["repo_id"], "")
        scores = exports.get(export_name.lower(), {})
        row[score_field] = scores.get(month, "")
        row[trend_field] = json.dumps([scores.get(key) for key in months], separators=(",", ":"))
        covered += month in scores
        if row["landscape_action"] in {"keep", "add"}:
            selected += 1
            selected_covered += month in scores

    if not selected_covered:
        raise SystemExit("OpenDigger returned no scores for the selected projects.")
    tmp_path = args.csv.with_suffix(".csv.tmp")
    try:
        with tmp_path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=fields, lineterminator=line_ending)
            writer.writeheader()
            writer.writerows(rows)
        tmp_path.replace(args.csv)
    finally:
        tmp_path.unlink(missing_ok=True)

    print(f"OpenDigger Global OpenRank {month}: {covered}/{len(rows)} repositories with scores.")
    print(f"Landscape keep/add: {selected_covered}/{selected} with scores for {month}.")
    print(f"OpenDigger export index: {len(index)}/{len(rows)} repository IDs.")
    aliases = sum(row["repo_id"] in index and index[row["repo_id"]].lower() != repo
                  for row, repo in zip(rows, repos))
    print(f"OpenDigger paths differing from Landscape names: {aliases}.")


if __name__ == "__main__":
    main()
