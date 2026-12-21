from datetime import date, datetime
from decimal import Decimal

from openpyxl import Workbook

from scripts.config import FIELDS, SCALE
from scripts.pipeline import build, finances, parse_date, profile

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
    assert parse_date(datetime(2026, 10, 7), "booking_date", epoch, True) == (None, "date_unknown")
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
