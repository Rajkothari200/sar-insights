import { ChevronDown, FileCheck2 } from 'lucide-react'
import { Panel, TableScroll } from './components'
import guidance from '../data/quality-guidance.json'
import type { Bundle } from './data'
import { dateLabel, integer, metric, money } from './format'

type Guidance = { category: string; rationale: string; owner: string; prevention: string }
const guidanceByIssue: Partial<Record<string, Guidance>> = guidance

function AuditValues({ value }: { value: Record<string, unknown> | null }) {
  if (!value) return <>—</>
  const entries = Object.entries(value).flatMap<[string, unknown]>(([key, item]) =>
    key === 'source' && item && typeof item === 'object' ? Object.entries(item) : [[key, item]])
  return <dl className="audit-values">{entries.map(([key, item]) => <div key={key}>
    <dt>{key.replaceAll('_', ' ')}</dt>
    <dd>{item === null ? 'Blank' : typeof item === 'object' ? JSON.stringify(item) : String(item)}</dd>
  </div>)}</dl>
}

export function Quality({ data, assessment }: { data: Bundle; assessment: boolean }) {
  const { quality, scale, demo } = data
  const raw = quality.stages[0], clean = quality.stages.at(-1)!
  const branchActions = quality.issues.flatMap(issue => {
    const action = guidanceByIssue[issue.code]
    return action ? [{ issue, action }] : []
  })
  const delta = (before: number, after: number) => money(after - before, scale) + ' (' + metric(before ? (after - before) * 100 / before : null, '%') + ')'
  return <>
    <div className="notice"><FileCheck2 size={19} /><p>{demo ? 'This report uses fictional shipments generated for the public demo.' : assessment ? 'This report covers the assessment workbook. Identifiers in the examples are redacted.' : 'This report covers the original workbook. Audit examples contain private workbook values.'} Counts cover the full dataset.</p></div>
    <div className="quality-counts">{[
      ['Raw rows', quality.raw], ['Retained jobs', quality.retained], ['Active jobs', quality.active],
      ['Finance eligible', clean.comparable], ['Exact repeats removed', quality.duplicates],
      ['Quarantined', quality.quarantined], ['Cancelled', quality.cancelled], ['Other exclusions', quality.otherExcluded],
    ].map(([label, count]) => <article className="panel mini-card" key={label}><span>{label}</span><strong>{integer.format(Number(count))}</strong></article>)}</div>
    <Panel title="3. Financial reconciliation" detail="Before and after cleaning on the same INR conversion basis">
      <TableScroll label="Financial reconciliation"><table><thead><tr>{['Stage','Rows','Comparable rows','Revenue','Revenue change','Gross profit','GP change'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>
        {quality.stages.map((stage, index) => <tr key={stage.label}><th scope="row">{stage.label}</th><td>{integer.format(stage.rows)}</td><td>{integer.format(stage.comparable)}</td><td>{money(stage.revenue, scale)}</td><td>{index ? money(stage.revenueDelta, scale) : '—'}</td><td>{money(stage.profit, scale)}</td><td>{index ? money(stage.profitDelta, scale) : '—'}</td></tr>)}
      </tbody><tfoot><tr><th scope="row" colSpan={3}>Net change</th><td colSpan={2}>{delta(raw.revenue, clean.revenue)}</td><td colSpan={2}>{delta(raw.profit, clean.profit)}</td></tr></tfoot></table></TableScroll>
      <p className="chart-note">Raw comparable includes exact repeats, conflicting versions and cancellations with usable amounts. {raw.rows - raw.comparable} raw rows lack a comparable amount pair.</p>
    </Panel>
    <Panel title="1–2. Findings and treatment" detail="Expand each finding for example rows, treatment rationale and affected branches">
      {quality.issues.map(issue => <details className="issue" key={issue.code}>
        <summary><span>{issue.label}<small>{issue.metrics}</small></span><span className="issue-count">{integer.format(issue.count)} {issue.count === 1 ? 'row' : 'rows'}</span><span className="tag">{issue.action}</span><ChevronDown size={16} /></summary>
        <div className="issue-content">
          {guidanceByIssue[issue.code] && <p><strong>{guidanceByIssue[issue.code]?.category} · {issue.action}.</strong> {guidanceByIssue[issue.code]?.rationale}</p>}
          <p><strong>{issue.severity} priority.</strong> {issue.recommendation}</p>
          <p>{integer.format(issue.occurrences)} {issue.occurrences === 1 ? 'observation' : 'observations'}. Branches affected · {Object.entries(issue.branches).map(([branch, count]) => branch + ' ' + count).join(', ')}.</p>
          <TableScroll label={issue.label + ' examples'}><table><thead><tr>{['Row','Job','Branch','Source value','Cleaned value'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>
            {issue.examples.map((row, index) => <tr key={row.row + '-' + index}><th scope="row">{row.row}</th><td>{row.job ?? '—'}</td><td>{row.branch ?? '—'}</td><td className="audit-value"><AuditValues value={row.before} /></td><td className="audit-value"><AuditValues value={row.after} /></td></tr>)}
          </tbody></table></TableScroll>
        </div>
      </details>)}
    </Panel>
    {branchActions.length > 0 && <Panel title="4. Branch action plan" detail="Issues to send back to the source teams">
      <TableScroll label="Branch action plan"><table>
        <thead><tr>{['Issue', 'Affected branches and rows', 'Responsible team', 'Source correction and preventive check'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{branchActions.map(({ issue, action }) => <tr key={issue.code}>
          <th scope="row">{issue.label}</th>
          <td>{Object.entries(issue.branches).map(([branch, count]) => branch + ' ' + count).join(', ')}</td>
          <td>{action.owner}</td><td>{action.prevention}</td>
        </tr>)}</tbody>
      </table></TableScroll>
    </Panel>}
    <Panel title="Reporting methodology">
      <div className="method">
        <div><h3>Booking and invoice dates</h3><p>Day-first text becomes ISO calendar dates. {demo ? 'Fictional native dates are used as stored.' : 'For columns with strong day/month inversion evidence, the report uses the reversed date when it fits the reporting period. It preserves a valid stored date when the reversal falls outside that period. Findings flag inferred dates, including cases where both readings fit.'} Unresolved bookings remain in all-month totals and can be reviewed using the unresolved-date filter. An invoice before a resolved booking is excluded from aging and paid days.</p></div>
        <div><h3>Currency and eligibility</h3><p>{quality.rateNote} {Object.entries(quality.rates).map(([key, value]) => '1 ' + key + ' = ₹' + value).join(' · ')}. Finance requires both amounts. Cancelled jobs remain in the audit and are excluded from active KPIs. Negative margins and extreme values remain in KPIs for review.</p></div>
        <div><h3>Outstanding and missing dates</h3><p>As of {dateLabel(data.asOf)}, an invoice is overdue after 60 calendar days if its payment date is blank. A delivered shipment with a blank invoice date enters the missing-invoice queue. An unresolved date needs confirmation before use in the relevant KPI.</p></div>
      </div>
    </Panel>
  </>
}
