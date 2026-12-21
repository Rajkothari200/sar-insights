import { describe, expect, it } from 'vitest'
import { exceptions, filterOptions, filterShipments, grouped, summarize, updateFilter } from './analytics'
import type { Shipment } from './analytics'

const sample: Shipment = {
  id: 'A', active: true, branch: 'Pune', zone: 'West', salesperson: 'Rep A', mode: 'Sea',
  direction: 'Export', status: 'Delivered', booking: '2026-09-01', invoice: '2026-09-01',
  payment: null, invoiceMissing: false, paymentMissing: true, invoiceUsable: true, paidDays: null,
  revenue: 100, cost: 120,
}

describe('shipment analytics', () => {
  it('uses a paired finance cohort, weighted GP and only eligible payments', () => {
    const result = summarize([sample, { ...sample, id: 'B', revenue: 300, cost: 100, paidDays: 10 },
      { ...sample, id: 'C', revenue: null, cost: 5, paidDays: 20 }])
    expect(result).toEqual({ revenue: 400, profit: 180, margin: 45, jobs: 3, avgDays: 15, paid: 2, finance: 2 })
    expect(summarize([sample, sample]).jobs).toBe(1)
  })
  it('handles zero and empty denominators', () => {
    expect(summarize([])).toMatchObject({ revenue: null, profit: null, margin: null, avgDays: null, jobs: 0 })
    expect(summarize([{ ...sample, revenue: 0, paidDays: 0 }])).toMatchObject({ margin: null, avgDays: 0 })
  })
  it('filters by all dimensions and clears invalid child selections', () => {
    const rows = [sample, { ...sample, id: 'B', booking: null, branch: 'Chennai', zone: 'South', salesperson: 'Rep B' },
      { ...sample, id: 'C', active: false }]
    expect(filterShipments(rows, { month: '2026-09', zone: 'West', branch: 'Pune', salesperson: 'Rep A', mode: 'Sea', direction: 'Export' })).toEqual([sample])
    expect(filterOptions(rows, 'branch', { zone: 'South' })).toEqual(['Chennai'])
    expect(updateFilter(rows, { branch: 'Pune', salesperson: 'Rep A' }, 'zone', 'South')).toEqual({ zone: 'South' })
    expect(filterShipments(rows, { month: 'Unresolved date' })).toHaveLength(1)
    expect(grouped(rows.slice(0, 2), 'salesperson')).toHaveLength(2)
    expect(grouped([sample, { ...sample, branch: 'Mumbai' }], 'salesperson')).toHaveLength(2)
  })
  it('flags strict 60-day aging and counts overlapping exceptions', () => {
    expect(exceptions([sample], '2026-10-31').map(e => e.category)).toEqual(['margin'])
    expect(exceptions([sample], '2026-11-01').map(e => e.category)).toEqual(['margin', 'overdue'])
    expect(exceptions([{ ...sample, invoice: null, invoiceMissing: true, invoiceUsable: false }], '2026-11-01').map(e => e.category)).toEqual(['margin', 'unbilled'])
    expect(exceptions([{ ...sample, paymentMissing: false }], '2026-11-01').map(e => e.category)).toEqual(['margin'])
  })
})
