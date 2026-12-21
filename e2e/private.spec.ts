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
    await expect(card('GP margin')).toContainText(decimal.format(item.margin) + '%')
    await expect(card('Eligible jobs')).toContainText(new Intl.NumberFormat('en-IN').format(item.jobs))
    await expect(card('Avg. payment days')).toContainText(decimal.format(item.days) + ' d')
    await expect(card('Avg. payment days')).toContainText(item.paid + ' valid paid jobs')
  })
}
