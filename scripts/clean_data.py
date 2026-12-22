import argparse
import csv
import json
from pathlib import Path

from openpyxl import load_workbook

from .pipeline import ISSUES, build, profile

SOURCE = Path("AI Product Engineer Assignment_Dataset.xlsx")
OUTPUT = Path("data/processed")


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Build the private workbook audit and dashboard bundle.")
    parser.add_argument("workbook", nargs="?", default=SOURCE, type=Path)
    args = parser.parse_args()
    workbook = load_workbook(args.workbook, read_only=False)
    try:
        bundle, audit = build(workbook)
        workbook_profile = profile(workbook)
    finally:
        workbook.close()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    write_json(OUTPUT / "bundle.json", bundle)
    write_json(OUTPUT / "shipments.cleaned.json", bundle["shipments"])
    write_json(OUTPUT / "data-quality-report.json", bundle["quality"])
    write_json(OUTPUT / "reconciliation.json", bundle["quality"]["stages"])
    write_json(OUTPUT / "data-profile.json", workbook_profile)
    with (OUTPUT / "cleaning-audit.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["code", "label", "row", "job", "branch", "before", "after", "action",
                         "severity", "affected_metrics", "source_recommendation"])
        for item in audit:
            label, action, severity, metrics, recommendation = ISSUES[item["code"]]
            job, branch = (str(item[key]) if item[key] is not None else "" for key in ("job", "branch"))
            safe = lambda value: "'" + value if value.startswith(("=", "+", "-", "@", "\t", "\r")) else value
            writer.writerow([item["code"], label, item["row"], safe(job), safe(branch),
                             json.dumps(item["before"]), json.dumps(item["after"]),
                             action, severity, metrics, recommendation])
    print(json.dumps({key: value for key, value in bundle["quality"].items() if key != "issues"}))
    print("Issues:", [(item["code"], item["count"], item["occurrences"]) for item in bundle["quality"]["issues"]])


if __name__ == "__main__":
    main()
