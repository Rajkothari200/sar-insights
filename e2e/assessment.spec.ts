import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('imports only the reviewed workbook attachment, entirely within the browser tab', async ({ page }) => {
  const verified = JSON.parse(readFileSync('data/processed/expected-kpis.json', 'utf8'))[0]
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 })
  await page.goto('/')
  await expect(page.getByText('Fictional demo data')).toBeVisible()
  await page.getByText('Open assessment data', { exact: true }).click()
  const picker = page.getByLabel('Assessment JSON')
  await picker.setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('Choose the original')
  await expect(page.getByText('Fictional demo data')).toBeVisible()

  await page.getByLabel('Month', { exact: true }).selectOption('2026-09')
  const requests: string[] = []
  page.on('request', request => {
    if (['xhr', 'fetch'].includes(request.resourceType()) || request.method() !== 'GET') requests.push(request.url())
  })
  await picker.setInputFiles('private/submission/SAR-Insights-Assessment.json')
  await expect(page.getByText('Assessment data — de-identified')).toBeVisible()
  await expect(page.getByLabel('Month', { exact: true })).toHaveValue('')
  const card = (name: string) => page.locator('.kpi').filter({ has: page.getByRole('heading', { name, exact: true }) })
  await expect(card('Total revenue').locator('strong')).toHaveAttribute('title', inr.format(verified.revenue))
  await expect(card('Gross profit').locator('strong')).toHaveAttribute('title', inr.format(verified.profit))
  await expect(card('Eligible jobs').locator('strong')).toHaveText(new Intl.NumberFormat('en-IN').format(verified.jobs))
  const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
  await expect(card('GP margin').locator('strong')).toHaveText(decimal.format(verified.margin) + '%')
  await expect(card('Avg. payment days').locator('strong')).toHaveText(decimal.format(verified.days) + ' d')
  await expect(card('Avg. payment days').locator('p')).toContainText(verified.paid + ' valid paid jobs')
  await page.getByRole('link', { name: 'Data Quality' }).click()
  await expect(page.getByRole('row', { name: /^Finance eligible/ }).getByRole('cell').nth(2)).toHaveText(inr.format(verified.revenue))
  await expect(page.locator('summary').filter({ hasText: 'Salesperson capitalization variants' })).toBeVisible()
  expect(requests).toEqual([])
  await page.getByRole('link', { name: 'Overview' }).click()
  await page.getByRole('button', { name: 'Return to fictional demo' }).click()
  await expect(page.getByText('Fictional demo data')).toBeVisible()
  await page.getByText('Open assessment data', { exact: true }).click()
  await picker.setInputFiles('private/submission/SAR-Insights-Assessment.json')
  await expect(page.getByText('Assessment data — de-identified')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Fictional demo data')).toBeVisible()
})
