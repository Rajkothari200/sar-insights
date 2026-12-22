"""Independent cross-check for the supplied workbook, including source-derived browser cases."""
import json
from collections import Counter, defaultdict
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from statistics import mean

from openpyxl import load_workbook

# Lock the reviewed assumptions independently of the ETL and dashboard configuration.
SOURCE = Path("AI Product Engineer Assignment_Dataset.xlsx")
OUTPUT = Path("data/processed")
FX = {"INR": Decimal(1), "USD": Decimal(85), "AED": Decimal("23.15")}
UNITS = 10_000
SNAPSHOT = date(2026, 12, 23)


def source_date(value, booking=False):
    """Decode the observed 2026 export signature, independently of the production detector."""
    if value is None:
        return None
    end = date(2026, 11, 30) if booking else SNAPSHOT
    if isinstance(value, str):
        result = datetime.strptime(value, "%d/%m/%Y").date()
        if result.day <= 12:
            raise ValueError("Unexpected ambiguous text date. Review the workbook convention.")
    else:
        result = value.date()
        # In this export the day of an inverted serial encodes the reporting month.
        if 9 <= result.day <= end.month:
            result = date(result.year, result.day, result.month)
    if not date(2026, 9, 1) <= result <= end:
        raise ValueError("Unexpected date outside the reviewed workbook signature.")
    return result


def source_totals(records):
    # Accumulate in separate currency ledgers, then translate each subtotal once.
    ledger = defaultdict(lambda: [Decimal(0), Decimal(0)])
    for row in records:
        currency = row["currency"]
        ledger[currency][0] += Decimal(str(row["revenue"]))
        ledger[currency][1] += Decimal(str(row["cost"]))
    revenue = sum((pair[0] * FX[code] for code, pair in ledger.items()), Decimal(0))
    cost = sum((pair[1] * FX[code] for code, pair in ledger.items()), Decimal(0))
    return revenue, revenue - cost


def source_cohorts(sheet):
    columns, *values = sheet.values
    unique = {}
    rows = []
    for number, record in enumerate(values, 2):
        if all(value is None for value in record):
            continue
        row = dict(zip(columns, record), row=number)
        rows.append(row)
        unique.setdefault(record, row)
    distinct = list(unique.values())
    versions = Counter(str(r["job_no"] or "").strip() for r in distinct)
    retained = [r for r in distinct if r["job_no"] and versions[str(r["job_no"]).strip()] == 1]
    live = [r for r in retained if r["status"] != "Cancelled"]
    active = [r for r in live if r["status"] in {"Delivered", "In transit", "Booked"}]
    # Fail loudly if a new workbook invalidates the paired baseline assumption.
    for row in rows:
        if row["currency"] not in FX or any(
            type(row[key]) not in (float, int) or row[key] < 0 for key in ("revenue", "cost")
        ):
            raise ValueError(f"Review financial eligibility at row {row['row']}")
    return rows, distinct, retained, live, active, active


def derive_rows(retained):
    zones = defaultdict(Counter)
    for row in retained:
        zones[row["branch"]][row["zone"]] += 1
    expected = {}
    for row in retained:
        booking = source_date(row["booking_date"], booking=True)
        invoice = source_date(row["invoice_date"])
        payment = source_date(row["payment_date"])
        invoice_ok = bool(invoice and invoice >= booking)
        days = (payment - invoice).days if invoice_ok and payment and payment >= invoice else None
        revenue, profit = source_totals([row])
        expected[row["row"]] = {
            "id": row["job_no"].strip(), "booking": booking.isoformat(),
            "invoice": invoice.isoformat() if invoice else None,
            "payment": payment.isoformat() if payment else None,
            "invoiceUsable": invoice_ok, "invoiceMissing": invoice is None,
            "paymentMissing": payment is None, "paidDays": days,
            "zone": zones[row["branch"]].most_common(1)[0][0],
            "active": row["status"] in {"Booked", "Delivered", "In transit"},
            "revenue": revenue * UNITS, "cost": (revenue - profit) * UNITS,
            **{key: row[key] for key in ("branch", "mode", "direction", "salesperson", "status")},
        }
    return expected


def check_bundle(bundle, cohorts, expected):
    if bundle["demo"] or bundle["scale"] != UNITS or bundle["asOf"] != SNAPSHOT.isoformat():
        raise ValueError("Wrong workbook mode, currency scale or reporting cutoff")
    quality = bundle["quality"]
    raw, distinct, retained, live, active, _ = cohorts
    counts = {"raw": len(raw), "unique": len({r["job_no"] for r in raw}), "retained": len(retained),
              "duplicates": len(raw) - len(distinct), "quarantined": len(distinct) - len(retained),
              "cancelled": len(retained) - len(live), "active": len(active), "otherExcluded": len(live) - len(active)}
    for key, count in counts.items():
        if quality[key] != count:
            raise ValueError(f"Count mismatch for {key}")
    previous = None
    for stage, records in zip(quality["stages"], cohorts, strict=True):
        revenue, profit = source_totals(records)
        values = {"rows": len(records), "comparable": len(records),
                  "revenue": revenue * UNITS, "profit": profit * UNITS}
        for field in ("revenue", "profit"):
            values[field + "Delta"] = values[field] - previous[field] if previous else 0
        for key, value in values.items():
            if stage[key] != value:
                raise ValueError(f"Reconciliation mismatch at {stage['label']} for {key}")
        previous = values

    actual = {r["row"]: r for r in bundle["shipments"]}
    if len(actual) != len(bundle["shipments"]) or actual.keys() != expected.keys():
        raise ValueError("Retained source rows differ")
    differences = defaultdict(list)
    for number, fields in expected.items():
        for key, value in fields.items():
            if actual[number][key] != value:
                differences[key].append(number)
    if differences:
        raise ValueError("Source mismatch: " + ", ".join(
            f"{key} on {len(numbers)} rows (first row {numbers[0]})" for key, numbers in differences.items()))


def browser_cases(active, expected):
    cases = []
    records = [(source, expected[source["row"]]) for source in active]
    rep = next(r["salesperson"] for _, r in records if r["zone"] == "East")
    months = sorted({r["booking"][:7] for _, r in records})
    filters = [
        ("all", {}), ("zone", {"zone": "East"}), ("branch", {"branch": "Pune"}),
        ("salesperson", {"salesperson": rep}),
        *((month, {"month": month}) for month in months),
        ("combined", {"month": "2026-10", "zone": "East", "mode": "Sea", "direction": "Export"}),
    ]
    for label, criteria in filters:
        group = [(source, row) for source, row in records if all(
            (row["booking"][:7] if key == "month" else row[key]) == value for key, value in criteria.items())]
        revenue, profit = source_totals(source for source, _ in group)
        days = [row["paidDays"] for _, row in group if row["paidDays"] is not None]
        cases.append({
            "label": label, "filters": criteria, "jobs": len(group),
            "revenue": float(revenue), "profit": float(profit),
            "margin": float(profit * 100 / revenue), "days": mean(days), "paid": len(days),
        })
    return cases


def main():
    workbook = load_workbook(SOURCE, read_only=True)
    try:
        cohorts = source_cohorts(workbook["shipments"])
    finally:
        workbook.close()
    expected = derive_rows(cohorts[2])
    cases = browser_cases(cohorts[4], expected)
    bundle = json.loads((OUTPUT / "bundle.json").read_text(encoding="utf-8"))
    check_bundle(bundle, cohorts, expected)
    (OUTPUT / "expected-kpis.json").write_text(json.dumps(cases, indent=2) + "\n", encoding="utf-8")
    print(f"Verified {len(expected)} source rows and all {len(cohorts)} reconciliation stages.")
    for case in cases:
        print({key: value for key, value in case.items() if key != "filters"})


if __name__ == "__main__":
    main()
