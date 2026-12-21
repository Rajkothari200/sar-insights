from datetime import date
from decimal import Decimal

AS_OF = date(2026, 12, 23)
BOOKING_PERIOD = (date(2026, 9, 1), date(2026, 11, 30))
EVENT_PERIOD = (BOOKING_PERIOD[0], AS_OF)
RATES = {"INR": Decimal("1"), "USD": Decimal("85"), "AED": Decimal("23.15")}
RATE_NOTE = "Fixed illustrative INR reference rates adopted for this assessment on 23 Dec 2026. Use ledger FX for accounting."
SCALE = 10_000
BRANCH_ZONE = {
    "Ahmedabad": "West", "Mumbai": "West", "Pune": "West",
    "Bengaluru": "South", "Chennai": "South", "Kochi": "South",
    "Delhi": "North", "Jaipur": "North", "Ludhiana": "North",
    "Bhubaneswar": "East", "Guwahati": "East", "Kolkata": "East",
}
FIELDS = (
    "job_no", "booking_date", "branch", "zone", "salesperson", "customer",
    "mode", "direction", "origin", "destination", "revenue", "cost",
    "currency", "invoice_date", "payment_date", "status",
)
DATES = ("booking_date", "invoice_date", "payment_date")
