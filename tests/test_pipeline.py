from datetime import date, datetime
from decimal import Decimal

import pytest
from openpyxl import Workbook
from openpyxl.utils.datetime import to_excel

from scripts.config import FIELDS, SCALE
from scripts.pipeline import build, finances, parse_date, profile
from scripts.validate_data import check_bundle, derive_rows, source_cohorts

BASE = dict(zip(FIELDS, [
    "T1", "05/09/2026", "Pune", "West", "Rep", "Account", "Sea", "Export",
    "INNSA", "SGSIN", 100, 75, "INR", "10/09/2026", "20/09/2026", "Delivered",
]))


def book(*records):
    workbook = Workbook()
    workbook.active.title = "shipments"
    workbook.active.append(FIELDS)
    for record in records:
        workbook.active.append([record.get(key) for key in FIELDS])
    return workbook


def test_duplicate_conflict_and_stage_reconciliation():
    workbook = book(BASE, BASE, BASE | {"job_no": "T2"}, BASE | {"job_no": "T2", "cost": 80},
                    BASE | {"job_no": "T3", "status": "Cancelled"}, BASE | {"job_no": "T4", "cost": None})
    data, audit = build(workbook)
    q = data["quality"]
    assert [stage["rows"] for stage in q["stages"]] == [6, 5, 3, 2, 2, 1]
    assert q["raw"] == q["retained"] + q["duplicates"] + q["quarantined"]
    assert (q["retained"], q["duplicates"], q["quarantined"], q["active"]) == (3, 1, 2, 2)
    for metric in ["revenue", "profit"]:
        assert q["stages"][0][metric] + sum(stage[metric + "Delta"] for stage in q["stages"]) == q["stages"][-1][metric]
    assert q["stages"][-1]["profit"] == 25 * SCALE
    assert [item["row"] for item in audit if item["code"] == "conflict"] == [4, 5]


def test_fx_and_missing_financial_values():
    assert finances(BASE | {"revenue": 1.23, "cost": 2.34, "currency": "AED"}) == (
        Decimal("28.4745"), Decimal("54.1710"))
    assert finances(BASE | {"revenue": None}) is None
    assert finances(BASE | {"cost": "unknown"}) is None
    assert finances(BASE | {"currency": "SGD"}) is None


def test_dates_and_ambiguity():
    epoch = book().epoch
    assert parse_date("05/09/2026", "booking_date", epoch, True) == (date(2026, 9, 5), "date_text")
    assert parse_date("2026-09-05", "booking_date", epoch, True) == (date(2026, 9, 5), None)
    assert parse_date(datetime(2026, 5, 9), "booking_date", epoch, True) == (date(2026, 9, 5), "date_swap")
    assert parse_date(datetime(2026, 10, 7), "booking_date", epoch, True) == (date(2026, 10, 7), None)
    assert parse_date(datetime(2026, 9, 17), "booking_date", epoch, True) == (date(2026, 9, 17), None)
    assert parse_date("31/09/2026", "booking_date", epoch, True) == (None, "date_unknown")
    assert parse_date("9/5/26", "booking_date", epoch, True) == (None, "date_unknown")


def test_chronology_and_negative_margin_keep_money():
    workbook = book(BASE | {"invoice_date": "04/09/2026", "cost": 125, "zone": "North"},
                    BASE | {"job_no": "T2", "payment_date": "09/09/2026"},
                    BASE | {"job_no": "T3", "invoice_date": None})
    data, audit = build(workbook)
    first, second, third = data["shipments"]
    assert first["active"] and not first["invoiceUsable"] and first["paidDays"] is None
    assert first["zone"] == "West"
    assert second["invoiceUsable"] and second["paidDays"] is None and not second["paymentMissing"]
    assert third["invoiceMissing"]
    assert {item["code"] for item in audit} >= {"margin", "zone", "invoice_sequence", "payment_sequence", "payment_no_invoice", "unbilled"}
    assert profile(workbook)["sheets"][0]["rows"] == 3


def test_workbook_row_numbers_survive_blank_separator():
    workbook = book(BASE, {}, BASE)
    _, audit = build(workbook)
    assert next(item for item in audit if item["code"] == "duplicate")["row"] == 4


def test_native_inversion_is_conditional_and_preserves_valid_bookings():
    # A mixed export contains a transposed cohort and genuine Excel dates.
    values = ["15/09/2026", datetime(2026, 3, 9), datetime(2026, 4, 10),
              datetime(2026, 6, 11), datetime(2026, 10, 4), datetime(2026, 9, 10)]
    workbook = book(*(BASE | {"job_no": str(i), "booking_date": value}
                      for i, value in enumerate(values)))
    data, audit = build(workbook)
    assert [row["booking"] for row in data["shipments"]] == [
        "2026-09-15", "2026-09-03", "2026-10-04", "2026-11-06", "2026-10-04", "2026-10-09"
    ]
    assert [(row["row"], row["after"]) for row in audit if row["code"] == "date_ambiguous"] == [
        (7, {"booking_date": "2026-10-09"})
    ]
    assert parse_date(to_excel(date(2026, 9, 7)), "booking_date", workbook.epoch, True) == (
        date(2026, 9, 7), None)
    assert parse_date(datetime(2026, 4, 5), "booking_date", workbook.epoch, True) == (None, "date_unknown")


def test_clean_native_export_does_not_trigger_transposition():
    data, _ = build(book(BASE | {"booking_date": datetime(2026, 9, 10),
                                 "invoice_date": datetime(2026, 10, 11),
                                 "payment_date": datetime(2026, 11, 12)}))
    row = data["shipments"][0]
    assert (row["booking"], row["invoice"], row["payment"], row["paidDays"]) == (
        "2026-09-10", "2026-10-11", "2026-11-12", 32)


def test_mixed_currency_waterfall_excludes_each_record_once():
    usd = BASE | {"job_no": "USD1", "currency": "USD", "revenue": 2, "cost": 1}
    aed = BASE | {"job_no": "AED1", "currency": "AED", "revenue": 1.23, "cost": 2.34}
    cancelled = BASE | {"job_no": "C", "status": "Cancelled"}
    data, _ = build(book(BASE, usd, usd, aed, cancelled))
    stages = data["quality"]["stages"]
    assert [(s["rows"], s["revenue"], s["profit"]) for s in stages] == [
        (5, 5684745, 1943035), (4, 3984745, 1093035), (4, 3984745, 1093035),
        (3, 2984745, 843035), (3, 2984745, 843035), (3, 2984745, 843035),
    ]
    assert stages[1]["revenueDelta"] == -170 * SCALE
    assert stages[3]["profitDelta"] == -25 * SCALE


def test_exact_copy_plus_conflicting_version_quarantines_both_survivors():
    changed = BASE | {"job_no": " T1 ", "currency": "USD"}
    data, audit = build(book(BASE, changed, BASE))
    assert data["shipments"] == []
    assert [(e["row"], e["code"]) for e in audit] == [(4, "duplicate"), (2, "conflict"), (3, "conflict")]
    assert data["quality"]["stages"][-1]["revenue"] == 0


def test_independent_check_detects_date_and_waterfall_corruption():
    record = BASE | {"booking_date": datetime(2026, 9, 7), "invoice_date": "16/09/2026"}
    workbook = book(record, record)
    cohorts = source_cohorts(workbook.active)
    expected = derive_rows(cohorts[2])
    data, _ = build(workbook)
    check_bundle(data, cohorts, expected)
    data["shipments"][0]["booking"] = None
    with pytest.raises(ValueError, match="booking on 1 rows"):
        check_bundle(data, cohorts, expected)
    data["quality"]["stages"][1]["profitDelta"] += 1
    with pytest.raises(ValueError, match="profitDelta"):
        check_bundle(data, cohorts, expected)


def test_ledger_and_dashboard_round_at_the_same_grain():
    record = BASE | {"revenue": 1.23456, "cost": 1}
    data, _ = build(book(record, record | {"job_no": "T2"}))
    final = data["quality"]["stages"][-1]
    assert final["revenue"] == sum(s["revenue"] for s in data["shipments"]) == 24692
    assert final["profit"] == sum(s["revenue"] - s["cost"] for s in data["shipments"]) == 4692


def test_blank_dates_are_distinct_from_invalid_numeric_dates():
    data, audit = build(book(BASE | {"invoice_date": "   ", "payment_date": None},
                             BASE | {"job_no": "T2", "payment_date": 0},
                             BASE | {"job_no": "T3", "payment_date": "  "}))
    first, second, third = data["shipments"]
    assert first["invoiceMissing"] and third["paymentMissing"]
    assert not second["paymentMissing"] and second["paidDays"] is None
    assert data["quality"]["missingDates"] == {"booking_date": 0, "invoice_date": 1, "payment_date": 2}
    assert [(e["row"], e["code"]) for e in audit if e["code"] in ("unbilled", "date_unknown")] == [
        (2, "unbilled"), (3, "date_unknown")]


def test_numeric_identifiers_are_safe_for_string_filters_and_search():
    data, _ = build(book(BASE | {"job_no": 0, "salesperson": 123, "origin": 456}))
    assert data["shipments"][0]["salesperson"] == "123"
    assert data["shipments"][0]["id"] == "0"
    assert data["quality"]["unique"] == 1


def test_unsafe_scaled_sums_stop_the_export():
    huge = BASE | {"revenue": 500_000_000_000}
    with pytest.raises(ValueError, match="safe integer"):
        build(book(huge, huge | {"job_no": "T2"}))


def test_checked_in_public_fixture_matches_the_fictional_generator():
    import json
    from pathlib import Path
    from scripts.demo_data import demo_workbook

    generated, _ = build(demo_workbook(), demo=True)
    assert json.loads(Path("data/demo.json").read_text(encoding="utf8")) == generated


def test_capitalization_variants_are_flagged_within_a_branch_without_merging():
    data, audit = build(book(BASE, BASE | {"job_no": "B", "salesperson": "REP"},
                             BASE | {"job_no": "C", "salesperson": "rep", "branch": "Mumbai"}))
    assert [e["job"] for e in audit if e["code"] == "salesperson_case"] == ["T1", "B"]
    assert [r["salesperson"] for r in data["shipments"]] == ["Rep", "REP", "rep"]
