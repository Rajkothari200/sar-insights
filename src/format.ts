export const integer = new Intl.NumberFormat('en-IN')
const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
export function money(amount: number | null, scale: number) {
  return amount === null ? '—' : rupees.format(amount / scale)
}
export function compactMoney(amount: number | null, scale: number) {
  if (amount === null) return '—'
  const value = amount / scale
  if (Math.abs(value) >= 1e7) return '₹' + decimal.format(value / 1e7) + ' Cr'
  if (Math.abs(value) >= 1e5) return '₹' + decimal.format(value / 1e5) + ' L'
  if (Math.abs(value) >= 1e3) return '₹' + decimal.format(value / 1e3) + ' K'
  return rupees.format(value)
}
export function metric(value: number | null, suffix = '') {
  return value === null ? '—' : decimal.format(value) + suffix
}
export function dateLabel(iso: string) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
}
export function monthLabel(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return month
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01'))
}
