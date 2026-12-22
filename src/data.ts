import type { Shipment } from './analytics'

export type AuditExample = {
  row: number
  job: string | number | null
  branch: string | number | null
  before: Record<string, unknown>
  after: Record<string, unknown> | null
}
export type Issue = {
  code: string; label: string; action: string; severity: string; metrics: string; recommendation: string
  count: number; occurrences: number; branches: Partial<Record<string, number>>; examples: AuditExample[]
}
export type Stage = {
  label: string; rows: number; comparable: number; revenue: number; profit: number
  revenueDelta: number; profitDelta: number
}
export interface Bundle {
  asOf: string
  scale: number
  demo: boolean
  shipments: Shipment[]
  quality: {
    raw: number; unique: number; retained: number; active: number; duplicates: number
    quarantined: number; cancelled: number; otherExcluded: number; currencyCounts: Record<string, number>
    missingDates: Record<string, number>; issues: Issue[]; stages: Stage[]
    rates: Record<string, string>; rateNote: string
  }
}
