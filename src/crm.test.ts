import { describe, expect, it } from 'vitest'
import { changeStage, initialDraft, loadEnquiries, localDay, queue, saveEnquiry, validate } from './crm'

const draft = { ...initialDraft, customer: 'Demo Co', contact: 'Demo Contact', origin: 'Pune', destination: 'Doha', volume: '2', followUp: '2026-12-21' }
const [item] = saveEnquiry([], draft)

describe('CRM', () => {
  it('rejects missing fields, invalid dates and nonpositive volume', () => {
    expect(Object.keys(validate(initialDraft))).toEqual(['customer', 'contact', 'origin', 'destination', 'volume', 'followUp'])
    expect(validate({ ...draft, followUp: '2026-02-30', volume: '-1' })).toHaveProperty('followUp')
    expect(saveEnquiry([], { ...draft, volume: '0' })).toEqual([])
  })
  it('creates, edits and changes stage while preserving identity', () => {
    expect(item.stage).toBe('New')
    const edited = saveEnquiry([item], { ...draft, volume: '3' }, item.id)
    expect(edited[0]).toMatchObject({ id: item.id, volume: '3' })
    expect(changeStage(edited, item.id, 'Quoted')[0].stage).toBe('Quoted')
  })
  it('uses local calendar days and excludes closed stages', () => {
    expect(localDay(new Date(2026, 11, 21, 23, 45))).toBe('2026-12-21')
    expect(queue(item, '2026-12-21')).toBe('Due today')
    expect(queue(item, '2026-12-22')).toBe('Overdue')
    expect(queue(item, '2026-12-20')).toBe('Upcoming')
    for (const stage of ['Won','Lost'] as const) expect(queue({ ...item, stage }, '2026-12-22')).toBe('Closed')
  })
  it('loads persisted records and recovers valid rows from malformed data', () => {
    expect(loadEnquiries({ getItem: () => JSON.stringify([item]) })).toEqual({ items: [item], recovered: false })
    expect(loadEnquiries({ getItem: () => JSON.stringify([item, {}, item]) })).toEqual({ items: [item], recovered: true })
    expect(loadEnquiries({ getItem: () => '{ broken' })).toEqual({ items: [], recovered: true })
  })
})
