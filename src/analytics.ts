export interface Shipment {
  id: string
  active: boolean
  branch: string
  zone: string
  salesperson: string
  mode: string
  direction: string
  status: string
  booking: string | null
  invoice: string | null
  payment: string | null
  invoiceMissing: boolean
  paymentMissing: boolean
  invoiceUsable: boolean
  paidDays: number | null
  revenue: number | null
  cost: number | null
}

export const filterKeys = ['month', 'zone', 'branch', 'salesperson', 'mode', 'direction'] as const
export type FilterKey = typeof filterKeys[number]
export type Filters = Partial<Record<FilterKey, string>>
export const UNKNOWN_MONTH = 'Unresolved date'
const dimensions: Record<FilterKey, (s: Shipment) => string> = {
  month: s => s.booking?.slice(0, 7) ?? UNKNOWN_MONTH,
  zone: s => s.zone, branch: s => s.branch, salesperson: s => s.salesperson,
  mode: s => s.mode, direction: s => s.direction,
}

export function filterShipments(shipments: Shipment[], filters: Filters) {
  return shipments.filter(row => row.active &&
    filterKeys.every(key => !filters[key] || dimensions[key](row) === filters[key]))
}

export function filterOptions(shipments: Shipment[], key: FilterKey, filters: Filters) {
  const upstream: Filters = {}
  if (key === 'branch' || key === 'salesperson') upstream.zone = filters.zone
  if (key === 'salesperson') upstream.branch = filters.branch
  return [...new Set(filterShipments(shipments, upstream).map(dimensions[key]))].sort()
}

export function updateFilter(shipments: Shipment[], filters: Filters, key: FilterKey, value: string) {
  const next = { ...filters, [key]: value }
  for (const child of ['branch', 'salesperson'] as const) {
    if (next[child] && !filterOptions(shipments, child, next).includes(next[child])) delete next[child]
  }
  return next
}

export function summarize(records: Shipment[]) {
  const ids = new Set<string>()
  let revenue = 0, profit = 0, paidDays = 0, paid = 0, finance = 0
  for (const row of records) {
    ids.add(row.id)
    if (row.revenue !== null && row.cost !== null) {
      revenue += row.revenue
      profit += row.revenue - row.cost
      finance++
    }
    if (row.paidDays !== null && row.paidDays >= 0) {
      paidDays += row.paidDays
      paid++
    }
  }
  return {
    revenue: finance ? revenue : null, profit: finance ? profit : null,
    margin: revenue ? profit * 100 / revenue : null,
    jobs: ids.size, avgDays: paid ? paidDays / paid : null, paid, finance,
  }
}

export type Group = { name: string; context: string } & ReturnType<typeof summarize>
export function grouped(records: Shipment[], key: 'zone' | 'branch' | 'salesperson' | 'month'): Group[] {
  const groups = new Map<string, { name: string; rows: Shipment[] }>()
  for (const row of records) {
    const name = dimensions[key](row)
    const id = key === 'salesperson' ? JSON.stringify([row.zone, row.branch, name]) : name
    const group = groups.get(id) ?? { name, rows: [] }
    group.rows.push(row)
    groups.set(id, group)
  }
  return [...groups.values()].map(({ name, rows }) => ({
    name, context: key === 'salesperson' ? rows[0].branch : key === 'branch' ? rows[0].zone : '',
    ...summarize(rows),
  }))
}

export const categories = {
  margin: 'Negative margin', overdue: 'Unpaid over 60 days', unbilled: 'Delivered without invoice',
} as const
export type Category = keyof typeof categories
export type Exception = { shipment: Shipment; category: Category; amount: number | null; age: number | null }

export function exceptions(records: Shipment[], asOf: string): Exception[] {
  const rows: Exception[] = []
  for (const shipment of records) {
    const { revenue, cost, invoice, invoiceUsable, paymentMissing, invoiceMissing, status } = shipment
    if (revenue !== null && cost !== null && revenue < cost)
      rows.push({ shipment, category: 'margin', amount: revenue - cost, age: null })
    if (invoiceUsable && invoice && paymentMissing) {
      const age = (Date.parse(asOf) - Date.parse(invoice)) / 86_400_000
      if (age > 60) rows.push({ shipment, category: 'overdue', amount: revenue, age })
    }
    if (status === 'Delivered' && invoiceMissing)
      rows.push({ shipment, category: 'unbilled', amount: revenue, age: null })
  }
  return rows
}
