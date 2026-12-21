"""Independently reconcile source totals and export expected values for private browser QA."""
import json
from pathlib import Path
from statistics import mean
from decimal import Decimal
from collections import Counter

from openpyxl import load_workbook
from .clean_data import OUTPUT, SOURCE, write_json
from .config import RATES


def main():
    bundle = json.loads((OUTPUT / "bundle.json").read_text(encoding="utf-8"))
    workbook = load_workbook(SOURCE, read_only=True)
    try:
        labels, *source = list(workbook["shipments"].values)
    finally:
        workbook.close()
    source = [record for record in source if any(value is not None for value in record)]
    distinct = list(dict.fromkeys(source))
    job_index = labels.index("job_no")
    counts = Counter(record[job_index] for record in distinct)
    kept = [dict(zip(labels, r)) for r in distinct if counts[r[job_index]] == 1]
    active = [row for row in kept if row["status"] in {"Delivered", "Booked", "In transit"}]
    assert len(active) == bundle["quality"]["active"]
    assert len(source) == bundle["quality"]["raw"]
    assert len(kept) == bundle["quality"]["retained"]

    def totals(rows):
        revenue = sum(Decimal(str(row["revenue"])) * RATES[row["currency"]] for row in rows)
        cost = sum(Decimal(str(row["cost"])) * RATES[row["currency"]] for row in rows)
        return revenue, revenue - cost

    for index, rows in [(0, [dict(zip(labels, r)) for r in source]), (-1, active)]:
        revenue, profit = totals(rows)
        stage = bundle["quality"]["stages"][index]
        assert (int(revenue * bundle["scale"]), int(profit * bundle["scale"])) == (stage["revenue"], stage["profit"])
    rows = [row for row in bundle["shipments"] if row["active"]]
    month = next(row["booking"][:7] for row in rows if row["booking"] and row["zone"] == "East")
    rep = next(row["salesperson"] for row in rows if row["zone"] == "East")
    tests = [
        ("all", {}), ("zone", {"zone": "East"}), ("branch", {"branch": "Pune"}),
        ("salesperson", {"salesperson": rep}), ("month", {"month": month}),
        ("combined", {"month": month, "zone": "East", "mode": "Sea", "direction": "Export"}),
    ]
    cases = []
    for label, filters in tests:
        group = [row for row in rows if all(((row["booking"] or "")[:7] if key == "month" else row[key]) == value for key, value in filters.items())]
        payments = []
        for row in group:
            if row["invoiceUsable"] and row["payment"]:
                from datetime import date
                elapsed = (date.fromisoformat(row["payment"]) - date.fromisoformat(row["invoice"])).days
                if elapsed >= 0:
                    payments.append(elapsed)
        raw_index = {row["job_no"]: row for row in active}
        revenue, profit = totals([raw_index[row["id"]] for row in group])
        assert group and len(group) == len({row["id"] for row in group})
        cases.append({
            "label": label, "filters": filters, "jobs": len(group), "revenue": float(revenue),
            "profit": float(profit), "margin": float(profit / revenue * 100), "days": mean(payments), "paid": len(payments)
        })
    write_json(OUTPUT / "expected-kpis.json", cases)
    print("Verified source rows and raw/cleaned financial totals.")
    print(json.dumps([{key: value for key, value in case.items() if key != "filters"} for case in cases], indent=2))


if __name__ == "__main__":
    main()
