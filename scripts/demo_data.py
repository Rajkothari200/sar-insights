from datetime import date, timedelta
from pathlib import Path
from random import Random

from openpyxl import Workbook
from .clean_data import write_json
from .config import BRANCH_ZONE, FIELDS
from .pipeline import build


def demo_workbook():
    rng = Random(187)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "shipments"
    sheet.append(FIELDS)
    for branch_number, (branch, zone) in enumerate(BRANCH_ZONE.items()):
        for month in (9, 10, 11):
            for offset in range(8):
                booking = date(2026, month, rng.randint(1, 25))
                invoice = booking + timedelta(days=rng.randint(1, 12))
                payment = invoice + timedelta(days=rng.randint(2, 32)) if offset in (0, 2) else None
                if payment and payment > date(2026, 12, 23):
                    payment = None
                status = "Delivered"
                currency = "INR"
                revenue = rng.randrange(80, 720) * 1000 + branch_number * 8000
                cost = round(revenue * rng.uniform(.63, .94))
                if offset == 1:
                    status, invoice = "In transit", None
                if offset == 2 and month == 9:
                    currency, revenue, cost = "USD", round(revenue / 85, 2), round(cost / 85, 2)
                if offset == 3 and month == 10:
                    currency, revenue, cost = "AED", round(revenue / 23.15, 2), round(cost / 23.15, 2)
                if offset == 4 and month == 9 and branch_number % 3 == 0:
                    cost = revenue + 18500
                if offset == 5 and month == 11 and branch_number % 3 == 1:
                    invoice = None
                if offset == 6 and month == 10 and branch_number % 3 == 2:
                    status, invoice = "Cancelled", None
                if offset == 7 and month == 9 and branch_number % 3 == 2:
                    status, invoice, revenue, cost = "Cancelled", None, 0, 0
                sea = offset % 3 != 0
                origin, destination = ("INNSA", "SGSIN") if sea else ("BOM", "SIN")
                if (offset + branch_number) % 2:
                    origin, destination = destination, origin
                sheet.append((
                    f"DEMO-{sheet.max_row:04}", booking.strftime("%d/%m/%Y") if offset == 0 else booking,
                    branch, "South" if branch == "Pune" and offset == 1 else zone,
                    f"Rep {branch_number + 1:02d}-{offset % 2 + 1}", f"Demo account {branch_number + 1}",
                    "Sea" if sea else "Air", "Export" if origin in ("INNSA", "BOM") else "Import",
                    origin, destination, revenue, cost, currency, invoice, payment, status,
                ))
    sheet.append(tuple(cell.value for cell in sheet[2]))
    return workbook


if __name__ == "__main__":
    bundle, _ = build(demo_workbook(), demo=True)
    path = Path("data/demo.json")
    path.parent.mkdir(parents=True, exist_ok=True)
    write_json(path, bundle)
