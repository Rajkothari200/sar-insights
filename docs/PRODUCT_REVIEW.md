# Product design review

The weekly meeting view prioritizes INR revenue, gross profit and margin, unique active jobs, paid-invoice days and the operational queue. It shows the booking period, reporting snapshot and data source together. The five KPIs and exception shortcuts fit in the first desktop and 375 px mobile viewport.

| Review finding | Interface change |
|---|---|
| The exception queue sat below two charts. Mobile filters took most of the first screen. | Raised exception links above the trend and condensed the KPI cards. Mobile filters open on demand and show active values when closed. |
| The overview zone chart answered revenue alone. Branch comparisons hid the table below the chart. | Added a zone scorecard for revenue, margin and jobs. Zone and branch pages lead with sortable values and keep the metric chart below. Salesperson rankings expose the selected sort and retain shared filters. |
| Exact month values required pointing at a chart. | Added a keyboard-operable monthly values disclosure. Trend and performance bars use an explicit zero reference line and retain negative GP values. |
| Filtering the exception queue zeroed other category totals. The amount column could be read as an unpaid balance. | Category controls filter the queue while retaining the shipment-filtered totals. The table labels gross loss and shipment revenue, and explains the limits of exposure figures. |
| Mobile navigation and CRM actions could lose focus. Audit examples appeared as dense JSON. | Moved focus to the current navigation link, destination heading and CRM form as appropriate. Escape returns mobile focus to the menu control. Labelled table scroll regions and displayed audit fields as key and value pairs. |
| A search or combination of shipment filters could produce a blank report. | Added contextual empty messages and clear actions that return keyboard focus to the relevant control. |

## Browser evidence

Chrome exercised the fictional demo at 1280, 768, 375 and 320 pixels. The screenshots in the local `private/screenshots` folder use fictional data. The baseline captures are `overview.png` and `mobile-overview.png`. Revised captures use the `review-` prefix for desktop overview, mobile overview, branch performance, salesperson rankings, exceptions, data quality and CRM.

At the time of the design review, the regression run included five demo browser checks and nine private workbook browser checks. Eight of the private checks compare all five KPIs to independently calculated source figures. The ninth checks reconciliation and inferred-date disclosure. Keyboard focus and overflow were tested in Chrome. See the [test report](TEST_REPORT.md).
