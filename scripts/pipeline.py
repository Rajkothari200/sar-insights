from collections import Counter, defaultdict
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from math import ceil
import re

from openpyxl.utils.datetime import from_excel

from .config import AS_OF, BOOKING_PERIOD, BRANCH_ZONE, DATES, EVENT_PERIOD, FIELDS, RATE_NOTE, RATES, SCALE

ISSUES = {
    "duplicate": ("Repeated exact row", "Excluded", "High", "All metrics", "Enforce one export row per job and deduplicate the export join."),
    "conflict": ("Conflicting job rows", "Quarantined", "High", "All metrics", "Use the job ledger to resolve the conflicting versions."),
    "missing_key": ("Missing job reference", "Quarantined", "High", "All metrics", "Require a job reference at source."),
    "text_cleanup": ("Field whitespace", "Fixed", "Low", "Filters", "Trim identifiers and dimensions before export."),
    "zone": ("Branch-zone mismatch", "Fixed", "High", "Zone attribution", "Verify the branch master and derive zone from branch."),
    "category": ("Unrecognized category or missing dimension", "Flagged", "High", "Grouping and eligibility", "Use the branch master and controlled lists for shipment entry."),
    "salesperson_case": ("Salesperson capitalization variants", "Flagged", "Medium", "Salesperson ranking and filters", "Confirm identities with employee IDs. Exact spellings remain separate until verified."),
    "route": ("Suspicious route code", "Flagged", "Medium", "Audit only", "Verify codes against the routing master and shipment direction."),
    "date_text": ("Day-first text date", "Fixed", "Low", "Date metrics", "Export ISO dates with an explicit date schema."),
    "date_ambiguous": ("Two plausible native dates", "Flagged", "High", "Booking month and invoice metrics", "Both dates fit. Verify the inferred day and month against the ledger."),
    "date_swap": ("Likely Excel day/month inversion", "Flagged", "High", "Booking month and invoice metrics", "Confirm inferred dates against the source system and export ISO dates."),
    "date_unknown": ("Unresolved or out-of-period date", "Flagged", "High", "Date metrics", "Confirm the date against the original booking, invoice or receipt."),
    "invoice_sequence": ("Invoice precedes booking", "Flagged", "High", "Aging and paid days", "Verify both dates against booking and billing ledgers."),
    "payment_sequence": ("Payment precedes invoice", "Flagged", "High", "Aging and paid days", "Verify the invoice date and receipt posting in the ledger."),
    "payment_no_invoice": ("Payment recorded without invoice", "Flagged", "High", "Paid days", "Link the receipt to its invoice."),
    "unbilled": ("Delivered without invoice date", "Flagged", "High", "Invoice coverage", "Check billing completion and enter the invoice date if billed."),
    "cancelled_zero": ("Cancelled with zero amounts", "Excluded", "Info", "Active KPIs", "Retain the cancellation and confirm any reversal at close."),
    "cancelled_value": ("Cancelled with recorded amounts", "Excluded", "High", "Active KPIs", "Reconcile charges, credits and reversals with Finance."),
    "finance": ("Incomplete, negative or unsupported financial input", "Flagged", "High", "Revenue and GP", "Confirm both amounts and currency against the ledger."),
    "active_zero": ("Active shipment with a zero amount", "Flagged", "Medium", "Revenue and GP", "Confirm the zero amount against tariffs and invoices."),
    "fx": ("Foreign currency translated to INR", "Fixed", "Info", "Revenue and GP", "Provide booked FX rates with original amounts and currency."),
    "margin": ("Negative gross profit", "Flagged", "Medium", "Margin exceptions", "Review pricing and costs before closing the job."),
    "outlier": ("Unusually large amount for the currency", "Flagged", "Medium", "Finance review", "Confirm the amount, currency and decimal placement against the invoice."),
}


def read_rows(sheet):
    header, *records = sheet.iter_rows()
    labels = tuple(cell.value for cell in header)
    if labels != FIELDS:
        raise ValueError(f"Unexpected shipments header: {labels}")
    return [dict(zip(labels, cells)) for cells in records if any(cell.value is not None for cell in cells)]


def profile(workbook):
    sheets = []
    for sheet in workbook:
        header, *rows = sheet.iter_rows()
        columns = []
        for index, cell in enumerate(header):
            cells = [row[index] for row in rows]
            values = [part.value for part in cells]
            columns.append({
                "name": cell.value, "missing": values.count(None),
                "distinctNonblank": len({value for value in values if value is not None}),
                "blankText": sum(isinstance(value, str) and not value.strip() for value in values),
                "paddedText": sum(isinstance(value, str) and value.strip() != value for value in values),
                "types": dict(Counter(f"{part.data_type}/{type(part.value).__name__}" for part in cells)),
                "formats": dict(Counter(part.number_format or "(blank cell)" for part in cells)),
            })
        sheets.append({"sheet": sheet.title, "rows": len(rows), "columns": columns})
    return {"excelEpoch": workbook.epoch.date().isoformat(), "sheets": sheets}


def has_inversion_pattern(rows, field, epoch):
    """Require both day-first text and a majority of native cells with inversion evidence."""
    text_days = []
    native = []
    for row in rows:
        value = row[field]
        if isinstance(value, str) and re.fullmatch(r"\d{2}/\d{2}/\d{4}", value.strip()):
            text_days.append(int(value.strip()[:2]))
        elif isinstance(value, date) or type(value) in (int, float):
            native.append(value)
    if not text_days or min(text_days) <= 12:
        return False
    # Only dates outside the window whose inverse fits count as anchors.
    anchors = {value for value in native if parse_date(value, field, epoch, True)[1] == "date_swap"}
    return len(anchors) >= 2 and sum(value in anchors for value in native) > len(native) / 2


def text_value(value):
    return "" if value is None else str(value).strip()


def is_blank(value):
    return value is None or (isinstance(value, str) and not value.strip())


def parse_date(value, field, epoch, invert_native):
    if is_blank(value):
        return None, None
    start, end = BOOKING_PERIOD if field == "booking_date" else EVENT_PERIOD
    try:
        if isinstance(value, str):
            if re.fullmatch(r"\d{2}/\d{2}/\d{4}", value.strip()):
                result = datetime.strptime(value.strip(), "%d/%m/%Y").date()
                action = "date_text"
            elif re.fullmatch(r"\d{4}-\d{2}-\d{2}", value.strip()):
                result, action = date.fromisoformat(value.strip()), None
            else:
                return None, "date_unknown"
        else:
            if type(value) in (int, float):
                value = from_excel(value, epoch)
            if not isinstance(value, date):
                return None, "date_unknown"
            result = value.date() if isinstance(value, datetime) else value
            action = None
            if invert_native and result.day <= 12 and result.day != result.month:
                inverse = result.replace(month=result.day, day=result.month)
                if start <= inverse <= end:
                    action = "date_ambiguous" if start <= result <= end else "date_swap"
                    result = inverse
        if start <= result <= end:
            return result, action
    except (ValueError, OverflowError, TypeError):
        pass
    return None, "date_unknown"


def decimal_value(value):
    try:
        number = Decimal(str(value))
        return number if number.is_finite() else None
    except (InvalidOperation, ValueError):
        return None


def finances(raw):
    revenue, cost = (decimal_value(raw[k]) for k in ("revenue", "cost"))
    rate = RATES.get(text_value(raw["currency"]).upper())
    if rate is None or revenue is None or cost is None or min(revenue, cost) < 0:
        return None
    return revenue * rate, cost * rate


def scaled_amounts(raw):
    # Dashboard and waterfall must sum the very same integer units.
    pair = finances(raw)
    if pair is None:
        return None
    return tuple(round(amount * SCALE) for amount in pair)


def row_value(value):
    return value.isoformat() if isinstance(value, date) else value


def bounds(raw_rows):
    values = defaultdict(list)
    for raw in raw_rows:
        if text_value(raw["status"]) == "Cancelled":
            continue
        for field in ("revenue", "cost"):
            amount = decimal_value(raw[field])
            if amount is not None and amount >= 0:
                values[(text_value(raw["currency"]).upper(), field)].append(amount)
    limits = {}
    for key, column in values.items():
        if len(column) >= 12:
            column.sort()
            q1, q3 = (column[ceil(p * len(column)) - 1] for p in (.25, .75))
            if q3 > q1:
                limits[key] = q3 + 3 * (q3 - q1)
    return limits


def build(workbook, *, demo=False):
    sheet = workbook["shipments"]
    cell_rows = read_rows(sheet)
    raw_rows = [{key: cell.value for key, cell in row.items()} for row in cell_rows]
    limits = bounds(raw_rows)
    invert = {field: not demo and has_inversion_pattern(raw_rows, field, workbook.epoch) for field in DATES}
    retained, audit = [], []
    exact = set()
    by_id = defaultdict(list)
    ledger = []
    context = {}

    def flag(code, before, after=None):
        audit.append({"code": code, **context, "before": before, "after": after})

    def row_context(index, raw):
        return {"row": cell_rows[index]["job_no"].row, "job": raw["job_no"], "branch": raw["branch"]}

    for idx, raw in enumerate(raw_rows):
        context = row_context(idx, raw)
        key = tuple((type(value), value) for value in raw.values())
        entry = {"raw": raw, "index": idx, "state": "retained", "money": scaled_amounts(raw)}
        ledger.append(entry)
        if key in exact:
            entry["state"] = "duplicate"
            flag("duplicate", {"source": {k: row_value(v) for k, v in raw.items()}})
            continue
        exact.add(key)
        identifier = text_value(raw["job_no"])
        by_id[identifier].append(entry)

    spellings = defaultdict(set)
    for identifier, entries in by_id.items():
        if identifier and len(entries) == 1:
            source = entries[0]["raw"]
            name = text_value(source["salesperson"])
            spellings[text_value(source["branch"]), name.casefold()].add(name)

    for identifier, entries in by_id.items():
        for entry in entries:
            idx, raw = entry["index"], entry["raw"]
            context = row_context(idx, raw)
            if not identifier or len(entries) > 1:
                reason = "missing_key" if not identifier else "conflict"
                entry["state"] = "quarantined"
                flag(reason, {"source": {k: row_value(v) for k, v in raw.items()}})
                continue

            clean = {k: v.strip() if isinstance(v, str) else v for k, v in raw.items()}
            changed = {k: v for k, v in raw.items() if isinstance(v, str) and v != clean[k]}
            if changed:
                flag("text_cleanup", changed, {k: clean[k] for k in changed})
            for key in ("branch", "zone", "salesperson", "mode", "direction", "status", "origin", "destination"):
                clean[key] = text_value(raw[key])
            branch = clean["branch"]
            zone = BRANCH_ZONE.get(branch)
            if zone and clean["zone"] != zone:
                flag("zone", {"zone": clean["zone"]}, {"zone": zone})
                clean["zone"] = zone
            for key, allowed in {
                "branch": BRANCH_ZONE, "zone": set(BRANCH_ZONE.values()), "mode": {"Air", "Sea"},
                "direction": {"Import", "Export"}, "status": {"Booked", "In transit", "Delivered", "Cancelled"},
            }.items():
                if clean[key] not in allowed:
                    flag("category", {key: clean[key]})
            if not clean["salesperson"] or not clean["customer"]:
                flag("category", {k: clean[k] for k in ("salesperson", "customer")})
            name = clean["salesperson"]
            if len(spellings[branch, name.casefold()]) > 1:
                flag("salesperson_case", {"salesperson": name})
            pattern = {"Air": "[A-Z]{3}", "Sea": "[A-Z]{2}[A-Z0-9]{3}"}.get(clean["mode"])
            if pattern and (
                not all(re.fullmatch(pattern, clean[k] or "") for k in ("origin", "destination"))
                or clean["origin"] == clean["destination"]
            ):
                flag("route", {k: clean[k] for k in ("origin", "destination")})

            dates = {}
            for key in DATES:
                original = raw[key]
                normalized, action = parse_date(original, key, workbook.epoch, invert_native=invert[key])
                dates[key] = normalized
                if action or (key == "booking_date" and not normalized):
                    flag(action or "date_unknown", {key: row_value(original), "format": cell_rows[idx][key].number_format},
                         {key: row_value(normalized)})
            booking, invoice, payment = (dates[key] for key in DATES)
            bad_invoice = bool(invoice and booking and invoice < booking)
            bad_payment = bool(payment and invoice and payment < invoice)
            chronology = {k: row_value(v) for k, v in dates.items()}
            if bad_invoice:
                flag("invoice_sequence", chronology)
            if bad_payment:
                flag("payment_sequence", chronology)
            if payment and is_blank(raw["invoice_date"]):
                flag("payment_no_invoice", chronology)
            if clean["status"] == "Delivered" and is_blank(raw["invoice_date"]):
                flag("unbilled", {"status": "Delivered", "invoice_date": None})

            money = entry["money"]
            source_money = {key: raw[key] for key in ("revenue", "cost", "currency")}
            cancelled = clean["status"] == "Cancelled"
            active = clean["status"] in {"Booked", "In transit", "Delivered"}
            if cancelled:
                entry["state"] = "cancelled"
                flag("cancelled_zero" if all(decimal_value(raw[k]) == 0 for k in ("revenue", "cost"))
                     else "cancelled_value", source_money)
            elif not active:
                entry["state"] = "inactive"
            if money is None:
                flag("finance", source_money)
            elif active:
                revenue, cost = money
                if min(money) == 0:
                    flag("active_zero", source_money)
                if revenue < cost:
                    flag("margin", source_money, {"grossProfitINR": (revenue - cost) / SCALE})
                if any(decimal_value(raw[k]) > limits.get((text_value(raw["currency"]).upper(), k), Decimal("Infinity"))
                       for k in ("revenue", "cost")):
                    flag("outlier", source_money)
            if money is not None and text_value(raw["currency"]).upper() != "INR":
                flag("fx", source_money, {"revenueINR": money[0] / SCALE, "costINR": money[1] / SCALE})
            retained.append({
                "id": identifier, "row": cell_rows[idx]["job_no"].row, "active": active,
                **{key: clean[key] or "Unknown" for key in ("branch", "zone", "salesperson", "mode", "direction", "status")},
                "booking": row_value(booking), "invoice": row_value(invoice), "payment": row_value(payment),
                "invoiceMissing": is_blank(raw["invoice_date"]), "paymentMissing": is_blank(raw["payment_date"]),
                "invoiceUsable": bool(invoice and not bad_invoice),
                "paidDays": (payment - invoice).days if payment and invoice and not bad_invoice and not bad_payment else None,
                "revenue": money[0] if money is not None else None,
                "cost": money[1] if money is not None else None,
                "original": source_money,
            })
    current = ledger
    stages = []
    for label, exclusion in (
        ("Raw comparable", None), ("After exact duplicates", "duplicate"),
        ("After quarantine", "quarantined"), ("After cancellations", "cancelled"),
        ("After ineligible status", "inactive"), ("Finance eligible", "no_money"),
    ):
        if exclusion == "no_money":
            current = [item for item in current if item["money"] is not None]
        elif exclusion:
            current = [item for item in current if item["state"] != exclusion]
        comparable = [item["money"] for item in current if item["money"] is not None]
        revenue = sum(pair[0] for pair in comparable)
        cost = sum(pair[1] for pair in comparable)
        if max(revenue, cost) > 2**53 - 1:
            raise ValueError("Scaled INR totals exceed JavaScript safe integer precision")
        profit = revenue - cost
        previous = stages[-1] if stages else None
        stages.append({
            "label": label, "rows": len(current), "comparable": len(comparable),
            "revenue": revenue, "profit": profit,
            "revenueDelta": revenue - previous["revenue"] if previous else 0,
            "profitDelta": profit - previous["profit"] if previous else 0,
        })

    counts = Counter(entry["state"] for entry in ledger)
    issues = []
    for code, (label, action, severity, metrics, recommendation) in ISSUES.items():
        hits = [entry for entry in audit if entry["code"] == code]
        if not hits:
            continue
        branches = Counter(str(branch or "Unknown") for _, branch in {(item["row"], item["branch"]) for item in hits})
        issues.append({
            "code": code, "label": label, "action": action, "severity": severity,
            "metrics": metrics, "recommendation": recommendation, "count": len({item["row"] for item in hits}),
            "occurrences": len(hits), "branches": dict(sorted(branches.items(), key=lambda pair: (-pair[1], pair[0]))),
            "examples": hits[:3],
        })

    missing = {key: sum(is_blank(row[key]) for row in raw_rows) for key in DATES}
    return {
        "asOf": AS_OF.isoformat(), "scale": SCALE, "demo": demo, "shipments": retained,
        "quality": {
            "raw": len(ledger), "unique": len(set(by_id) - {""}),
            "retained": len(retained), "active": sum(row["active"] for row in retained),
            "duplicates": counts["duplicate"], "quarantined": counts["quarantined"],
            "cancelled": counts["cancelled"], "otherExcluded": counts["inactive"],
            "currencyCounts": dict(Counter(text_value(row["currency"]).upper() or "Unknown" for row in raw_rows)), "missingDates": missing,
            "issues": issues, "stages": stages, "rates": {key: str(val) for key, val in RATES.items()},
            "rateNote": RATE_NOTE,
        },
    }, audit
