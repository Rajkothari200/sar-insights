"""Prepare the local, de-identified review file and Part B report after source verification."""
import argparse
from collections import Counter
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path

from openpyxl import load_workbook
from .clean_data import OUTPUT, SOURCE
from .pipeline import build
from .validate_data import check_bundle, derive_rows, source_cohorts

DESTINATION = Path("private/submission")
SHIPMENT_FIELDS = (
    "id", "active", "branch", "zone", "salesperson", "mode", "direction", "status",
    "booking", "invoice", "payment", "invoiceMissing", "paymentMissing",
    "invoiceUsable", "paidDays", "revenue", "cost",
)
AUDIT_FIELDS = {
    "job_no", "branch", "zone", "salesperson", "mode", "direction", "status",
    "booking_date", "invoice_date", "payment_date", "format", "revenue", "cost",
    "currency", "grossProfitINR", "revenueINR", "costINR",
}
# Treatment explanations and concrete ownership for each finding in this workbook.
TREATMENTS = json.loads((Path(__file__).resolve().parents[1] / "data/quality-guidance.json").read_text(encoding="utf8"))


def deidentify(bundle, source_rows):
    def aliases(field, prefix):
        values = sorted({str(r[field]).strip() for r in source_rows if r[field] is not None})
        return {value: f"{prefix}-{i:04}" for i, value in enumerate(values, 1)}

    jobs = aliases("job_no", "Job")
    reps = aliases("salesperson", "Rep")

    def redact(values):
        if values is None:
            return None
        sanitized = {}
        for key, value in values.items():
            if key == "source":
                sanitized[key] = redact(value)
            elif key in AUDIT_FIELDS:
                if key in ("job_no", "salesperson") and value is not None:
                    value = (jobs if key == "job_no" else reps)[str(value).strip()]
                sanitized[key] = value
        return sanitized

    shipments = [
        {**{key: row[key] for key in SHIPMENT_FIELDS}, "id": jobs[row["id"]],
         "salesperson": reps.get(row["salesperson"], "Unknown")}
        for row in bundle["shipments"]
    ]
    issues = [
        {**issue, "examples": [
            {"row": example["row"], "branch": example["branch"],
             "job": jobs.get(str(example["job"]).strip()),
             "before": redact(example["before"]), "after": redact(example["after"])}
            for example in issue["examples"]]}
        for issue in bundle["quality"]["issues"]
    ]
    return {"asOf": bundle["asOf"], "scale": bundle["scale"], "demo": False,
            "shipments": shipments, "quality": {**bundle["quality"], "issues": issues}}


def write_report(review):
    quality = review["quality"]
    scale = review["scale"]
    raw, *_, final = quality["stages"]

    def inr(value):
        return f"₹{Decimal(value) / scale:,.4f}"

    lines = [
        "# SAR Insights assessment data quality report",
        "",
        "For authorized assessment reviewers. Row numbers refer to the Excel worksheet. Identifiers are replaced with consistent aliases. Exact amounts, dates and branch details remain commercially sensitive.",
        "",
        "## 1. Findings and examples",
        "",
        f"The source contains {quality['raw']:,} rows and {quality['unique']:,} distinct job references. Each finding counts affected Excel rows once and counts every observation separately. A row may appear in several findings. Rows and unique job references can differ, especially for duplicates.",
        "",
        "Blank dates can reflect normal shipment and collection stages. A delivered job with a blank invoice needs review. After a usable invoice ages past 60 days, a blank payment needs follow-up. An invalid date is excluded from the relevant metric and kept distinct from a blank.",
        "",
        f"Raw blank date counts are {quality['missingDates']['booking_date']:,} bookings, {quality['missingDates']['invoice_date']:,} invoices and {quality['missingDates']['payment_date']:,} payments.",
        "",
        "## 2. Treatment and metric impact",
        "",
    ]
    for issue in quality["issues"]:
        guidance = TREATMENTS[issue["code"]]
        kind, reason = guidance["category"], guidance["rationale"]
        lines += [f"### {issue['label']}", "",
                  f"{kind}. **{issue['action']}**. {issue['count']:,} affected rows and {issue['occurrences']:,} observations. Metrics affected include {issue['metrics'].lower()}. {reason}", ""]
        for example in issue["examples"]:
            before = json.dumps(example["before"], ensure_ascii=False)
            after = ("No replacement value" if example["after"] is None else
                     json.dumps(example["after"], ensure_ascii=False))
            lines.append(f"- Excel row {example['row']}, {example['job']}, {example['branch']}. Original `{before}`. Cleaned entry or disposition `{after}`.")
        lines.append("")

    lines += [
        "## 3. Six-stage financial reconciliation", "",
        f"{quality['rateNote']} Each stage converts the same eligible amount pairs with the same rates ({', '.join(f'{key} {value}' for key, value in quality['rates'].items())} INR per unit). Revenue and cost are rounded per row to 0.0001 INR before addition. GP is revenue less cost.",
        "",
        "| Stage | Rows | Comparable | Revenue | Revenue change | Gross profit | GP change |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for stage in quality["stages"]:
        lines.append(f"| {stage['label']} | {stage['rows']:,} | {stage['comparable']:,} | {inr(stage['revenue'])} | {inr(stage['revenueDelta'])} | {inr(stage['profit'])} | {inr(stage['profitDelta'])} |")
    for name, key in (("Revenue", "revenue"), ("Gross profit", "profit")):
        change = final[key] - raw[key]
        lines += ["", f"{name} net change {inr(change)} ({Decimal(change) / raw[key]:+.4%})."]
    lines += ["", f"The final stage covers {quality['active']:,} active jobs and is the basis of the unfiltered assessment dashboard.",
              "", "## 4. Branch action plan", "",
              "| Source issue | Affected branches and rows | Responsible team | Correction and preventive validation |",
              "|---|---|---|---|"]
    for issue in quality["issues"]:
        guidance = TREATMENTS[issue["code"]]
        owner, action = guidance["owner"], guidance["prevention"]
        branches = ", ".join(f"{name} {n}" for name, n in issue["branches"].items())
        lines.append(f"| {issue['label']} | {branches} | {owner} | {action} |")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", nargs="?", default=SOURCE, type=Path)
    args = parser.parse_args()
    workbook = load_workbook(args.workbook)
    try:
        cohorts = source_cohorts(workbook["shipments"])
        expected = derive_rows(cohorts[2])
        bundle, audit = build(workbook)
        check_bundle(bundle, cohorts, expected)
        previous = json.loads((OUTPUT / "bundle.json").read_text(encoding="utf8"))
        if bundle != previous:
            raise ValueError("Run the cleaning pipeline before preparing the local reviewer files")
    finally:
        workbook.close()

    observations = Counter(entry["code"] for entry in audit)
    affected = Counter(code for code, _ in {(e["code"], e["row"]) for e in audit})
    for issue in bundle["quality"]["issues"]:
        assert (issue["count"], issue["occurrences"]) == (affected[issue["code"]], observations[issue["code"]])

    review = deidentify(bundle, cohorts[0])
    payload = json.dumps(review, ensure_ascii=False, separators=(",", ":")).encode()
    folded = payload.decode().casefold()
    for row in cohorts[0]:
        for field in ("job_no", "salesperson", "customer"):
            assert str(row[field]).strip().casefold() not in folded, f"Source {field} remains in reviewer file"
    DESTINATION.mkdir(parents=True, exist_ok=True)
    (DESTINATION / "SAR-Insights-Assessment.json").write_bytes(payload)
    (DESTINATION / "DATA_QUALITY_REPORT.md").write_text(write_report(review), encoding="utf8")
    print(f"Reviewed {len(review['shipments'])} jobs and {len(observations)} issue types.")
    print("Reviewer SHA-256", sha256(payload).hexdigest())
    print([(key, affected[key], observations[key]) for key in sorted(observations)])


if __name__ == "__main__":
    main()
