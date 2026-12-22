export const STORAGE_KEY = import.meta.env.MODE === 'private'
  ? 'sar-insights.private.enquiries.v1'
  : 'sar-insights.enquiries.v1'
export const stages = ['New','Quoted','Won','Lost'] as const
export const modes = ['Air','Sea'] as const
export const units = ['kg','CBM','TEU','Pallets'] as const
export type Stage = typeof stages[number]
export type Draft = {
  customer: string; contact: string; mode: string; origin: string; destination: string
  volume: string; unit: string; followUp: string
}
export type Enquiry = Draft & { id: string; stage: Stage }
export const textFields = ['customer', 'contact', 'origin', 'destination'] as const
export const initialDraft: Draft = { customer: '', contact: '', mode: 'Sea', origin: '', destination: '', volume: '', unit: 'CBM', followUp: '' }
export type Queue = 'Overdue' | 'Due today' | 'Upcoming' | 'Closed'

export function localDay(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return String(date.getFullYear()) + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const parsed = new Date(day)
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === day
}

export function queue(enquiry: Enquiry, today: string): Queue {
  if (enquiry.stage === 'Won' || enquiry.stage === 'Lost') return 'Closed'
  if (enquiry.followUp < today) return 'Overdue'
  return enquiry.followUp === today ? 'Due today' : 'Upcoming'
}

export function validate(draft: Draft) {
  const errors: Partial<Record<keyof Draft, string>> = {}
  for (const key of textFields) {
    if (!draft[key].trim()) errors[key] = 'Enter ' + (key === 'customer' ? 'a customer name.' : 'a ' + key + '.')
  }
  if (!modes.some(value => value === draft.mode)) errors.mode = 'Choose Air or Sea.'
  if (!units.some(value => value === draft.unit)) errors.unit = 'Choose a volume unit.'
  if (!draft.volume.trim() || !Number.isFinite(Number(draft.volume)) || Number(draft.volume) <= 0) errors.volume = 'Enter a positive volume.'
  if (!validDay(draft.followUp)) errors.followUp = 'Choose a valid follow-up date.'
  return errors
}

export function draftFields({ customer, contact, mode, origin, destination, volume, unit, followUp }: Draft): Draft {
  return { customer, contact, mode, origin, destination, volume, unit, followUp }
}

export function saveEnquiry(items: Enquiry[], draft: Draft, existingId?: string): Enquiry[] {
  if (Object.keys(validate(draft)).length) return items
  const clean = draftFields(draft)
  for (const key of textFields) clean[key] = clean[key].trim()
  if (existingId) return items.map(item => item.id === existingId ? { ...item, ...clean } : item)
  return [...items, { ...clean, id: crypto.randomUUID(), stage: 'New' }]
}

export function changeStage(items: Enquiry[], id: string, stage: Stage) {
  return items.map(item => item.id === id ? { ...item, stage } : item)
}

function hasDraftFields(value: Record<string, unknown>): value is Draft {
  return Object.keys(initialDraft).every(key => typeof value[key] === 'string')
}

export function loadEnquiries(storage: Pick<Storage, 'getItem'> = { getItem: key => localStorage.getItem(key) }): { items: Enquiry[]; recovered: boolean } {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return { items: [], recovered: false }
    const decoded: unknown = JSON.parse(raw)
    if (!Array.isArray(decoded)) return { items: [], recovered: true }
    const seen = new Set<string>()
    const entries: unknown[] = decoded
    const items = entries.filter((value): value is Enquiry => {
      if (!value || typeof value !== 'object') return false
      const entry = value as Record<string, unknown>
      const { id } = entry
      if (typeof id !== 'string' || !id.trim() || seen.has(id)) return false
      if (!stages.some(stage => stage === entry.stage) || !hasDraftFields(entry)) return false
      if (Object.keys(validate(entry)).length) return false
      seen.add(id)
      return true
    })
    return { items, recovered: items.length !== decoded.length }
  } catch {
    return { items: [], recovered: true }
  }
}

export type Change = { original?: Enquiry; draft: Draft } | { original: Enquiry; stage: Stage }

// Re-read before writing so an earlier tab cannot silently replace a newer list.
export function persistChange(change: Change) {
  const latest = loadEnquiries()
  if (latest.recovered) return { ...latest, warning: 'Saved entries could not be read. Changes were not saved.' }
  const { original } = change
  if (original && JSON.stringify(latest.items.find(item => item.id === original.id)) !== JSON.stringify(original)) {
    return { ...latest, warning: 'This enquiry changed elsewhere. Your changes were not saved. Review the latest row before editing again.' }
  }
  const items = 'stage' in change
    ? changeStage(latest.items, change.original.id, change.stage)
    : saveEnquiry(latest.items, change.draft, original?.id)
  if (items === latest.items) return { ...latest, warning: 'Invalid enquiry. Changes were not saved.' }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    return { items, recovered: false, warning: '' }
  } catch {
    return { ...latest, warning: 'Changes were not saved. Check browser storage space and permissions, then retry.' }
  }
}
