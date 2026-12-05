#!/usr/bin/env python3
"""Turn one apps/agent/runs/*.json file into rows for the eval Google Sheet.

Usage:
  build_rows.py <run.json> [--checkbox-cols N] [--out rows.json]

Prints a JSON object:
  {"runName", "from", "to", "tabDate", "count", "rows": [[...], ...]}

Each row matches the review tab's columns:
  A run | B week | C title | D start date | E end date | F start time |
  G venue | H category | I link | J source | K description (English) |
  L good? (empty) | M what's wrong (empty) | N.. one FALSE per checkbox column

Dates and times start with an apostrophe so Google Sheets keeps them as
text instead of turning them into date values.
"""
import argparse
import json
import sys


def as_text(value):
    # A leading apostrophe tells Sheets "store this as plain text".
    return "'" + value if value else ""


def build(run, checkbox_cols):
    week = f"{run['from']} → {run['to']}"
    rows = []
    for e in run["events"]:
        rows.append([
            run["runName"],
            week,
            e.get("title", ""),
            as_text(e.get("startDate")),
            as_text(e.get("endDate")),
            as_text(e.get("startTime")),
            e.get("venue", ""),
            ", ".join(e.get("category", [])),
            e.get("link", ""),
            e.get("source", ""),
            # summaryEn is English for every event; description may be German.
            e.get("summaryEn") or e.get("description", ""),
            "",  # good? (y/n)  - filled in by the reviewer
            "",  # what's wrong - filled in by the reviewer
        ] + [False] * checkbox_cols)
    return rows


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("run_file")
    p.add_argument("--checkbox-cols", type=int, default=6,
                   help="number of failure-category checkbox columns after 'what's wrong' (default 6)")
    p.add_argument("--out", help="also write the result to this file")
    args = p.parse_args()

    with open(args.run_file, encoding="utf-8") as f:
        run = json.load(f)

    result = {
        "runName": run["runName"],
        "from": run["from"],
        "to": run["to"],
        "tabDate": run["runName"][:10],
        "count": len(run["events"]),
        "rows": build(run, args.checkbox_cols),
    }
    text = json.dumps(result, ensure_ascii=False)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text)
    sys.stdout.write(text + "\n")


if __name__ == "__main__":
    main()
