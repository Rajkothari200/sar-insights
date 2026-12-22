import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

type Check = { label: string; filters: Record<string, string>; revenue: number; profit: number; margin: number; jobs: number; days: number; paid: number }
const cases: Check[] = JSON.parse(readFileSync('data/processed/expected-kpis.json', 'utf8'))
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const labels: Record<string, string> = { month: 'Month', zone: 'Zone', branch: 'Branch', salesperson: 'Salesperson', mode: 'Mode', direction: 'Direction' }

for (const item of cases) {
  test('workbook KPIs match independent source calculation for ' + item.label, async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Private source workbook')).toBeVisible()
    for (const [key, value] of Object.entries(item.filters)) await page.getByLabel(labels[key], { exact: true }).selectOption(value)
    const card = (name: string) => page.locator('.kpi').filter({ has: page.getByRole('heading', { name, exact: true }) })
    await expect(card('Total revenue').locator('strong')).toHaveAttribute('title', money.format(item.revenue))
    await expect(card('Gross profit').locator('strong')).toHaveAttribute('title', money.format(item.profit))
    await expect(card('GP margin').locator('strong')).toHaveText(decimal.format(item.margin) + '%')
    await expect(card('Eligible jobs').locator('strong')).toHaveText(new Intl.NumberFormat('en-IN').format(item.jobs))
    await expect(card('Avg. payment days').locator('strong')).toHaveText(decimal.format(item.days) + ' d')
    await expect(card('Avg. payment days').locator('p')).toHaveText(item.paid + ' valid paid jobs')
  })
}

test('quality report reconciles to the independent total and labels date uncertainty', async ({ page }) => {
  await page.goto('/#quality')
  const all = cases.find(item => item.label === 'all')!
  const finalStage = page.getByRole('row', { name: /^Finance eligible/ })
  await expect(finalStage.getByRole('cell').nth(2)).toHaveText(money.format(all.revenue))
  await expect(finalStage.getByRole('cell').nth(4)).toHaveText(money.format(all.profit))
  await expect(page.getByText(/1 AED = .*23\.15/)).toContainText('1 AED = ₹23.15')
  const dual = page.locator('summary').filter({ hasText: 'Two plausible native dates' })
  await expect(dual).toContainText('Flagged')
  await dual.click()
  await expect(page.getByText(/Both dates fit/)).toBeVisible()
})

test('private mode leaves same-origin demo enquiries alone', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('sar-insights.enquiries.v1', 'demo sentinel'))
  await page.goto('/#crm')
  await expect(page.getByRole('button', { name: 'New enquiry' })).toBeEnabled()
  await expect(page.getByRole('status')).toHaveCount(0)
  await page.evaluate(() => localStorage.setItem('sar-insights.private.enquiries.v1', 'private sentinel'))
  await page.reload()
  await expect(page.getByRole('status')).toContainText('read-only')
  expect(await page.evaluate(() => localStorage.getItem('sar-insights.enquiries.v1'))).toBe('demo sentinel')
})
