import { useRef, useState } from 'react'
import { ArrowRight, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { categories, exceptions, filterKeys, filterOptions, grouped, summarize, UNKNOWN_MONTH } from './analytics'
import type { Category, Exception, FilterKey, Filters, Group, Shipment } from './analytics'
import { Empty, Panel, SortHeader, TableScroll } from './components'
import { compactMoney, dateLabel, integer, metric, money, monthLabel } from './format'

const filterLabels = { month: 'Month', zone: 'Zone', branch: 'Branch', salesperson: 'Salesperson', mode: 'Mode', direction: 'Direction' }
const filterPlaceholders = { month: 'All months', zone: 'All zones', branch: 'All branches', salesperson: 'All salespeople', mode: 'All modes', direction: 'All directions' }

export function Filterbar({ records, filters, onChange, onReset }: {
  records: Shipment[]; filters: Filters; onChange: (key: FilterKey, value: string) => void; onReset: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const active = filterKeys.filter(key => filters[key])
  const mobileToggle = useRef<HTMLButtonElement>(null)
  const fields = useRef<HTMLDivElement>(null)

  function reset() {
    onReset()
    const first = fields.current?.querySelector('select')
    if (first?.getClientRects().length) first.focus()
    else mobileToggle.current?.focus()
  }
  return <section className="filterbar" aria-label="Shipment filters">
    <div className="filter-heading">
      <div className="desktop-filters"><SlidersHorizontal size={15} /><strong>Shipment filters</strong></div>
      <button className="mobile-filters text-button" ref={mobileToggle} type="button" aria-expanded={expanded} aria-controls="shipment-filter-fields" onClick={() => setExpanded(!expanded)}>
        <SlidersHorizontal size={15} /> Filters{active.length > 0 && ' (' + active.length + ')'} <ChevronDown size={14} />
      </button>
      {active.length > 0 && <button className="text-button reset-filters" onClick={reset}><RotateCcw size={14} /> Reset filters</button>}
    </div>
    <div id="shipment-filter-fields" ref={fields} className={'filters' + (expanded ? ' filters-open' : '')}>{filterKeys.map(key => <label key={key}>{key === 'month' ? 'Booking month' : filterLabels[key]}
      <select aria-label={filterLabels[key]} value={filters[key] ?? ''} onChange={e => onChange(key, e.currentTarget.value)}>
        <option value="">{filterPlaceholders[key]}</option>
        {filterOptions(records, key, filters).map(value => <option key={value} value={value}>{key === 'month' ? monthLabel(value) : value}</option>)}
      </select>
    </label>)}</div>
    {active.length > 0 && <p className="mobile-filter-summary">
      {active.map(key => key === 'month' ? monthLabel(filters[key]!) : filters[key]).join(' · ')}
    </p>}
  </section>
}

type PerformanceMetric = 'revenue' | 'profit' | 'margin' | 'jobs'
const metricLabels: Record<PerformanceMetric, string> = { revenue: 'Revenue', profit: 'Gross profit', margin: 'GP %', jobs: 'Jobs' }

function performanceValue(key: PerformanceMetric, value: number | null, scale: number, compact = false) {
  if (key === 'revenue' || key === 'profit') return compact ? compactMoney(value, scale) : money(value, scale)
  return metric(value, key === 'margin' ? '%' : '')
}

function Trend({ records, scale }: { records: Shipment[]; scale: number }) {
  const rows = grouped(records, 'month').filter(row => row.name !== UNKNOWN_MONTH)
    .sort((a, b) => a.name.localeCompare(b.name)).map(row => ({ ...row, label: monthLabel(row.name) }))
  const unresolved = records.filter(row => !row.booking).length
  return <Panel title="Monthly performance" detail="Revenue and gross profit by booking month">
    {rows.length ? <div className="chart-box" role="img" aria-label="Revenue and gross profit by booking month">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart accessibilityLayer={false} data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 5 }} barGap={5}>
          <CartesianGrid stroke="#e6ecf3" vertical={false} strokeDasharray="4 4" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 11 }} tickMargin={11} />
          <YAxis domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} tickFormatter={val => compactMoney(val, scale)} tick={{ fill: '#526279', fontSize: 11 }} axisLine={false} tickLine={false} width={68} />
          <Tooltip formatter={value => money(typeof value === 'number' ? value : null, scale)} cursor={{ fill: '#f0f5fa' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
          <ReferenceLine y={0} stroke="#53647b" />
          <Bar dataKey="revenue" name="Revenue" fill="#285d9e" maxBarSize={32} isAnimationActive={false} />
          <Bar dataKey="profit" name="Gross profit" fill="#087a6d" maxBarSize={32} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div> : <Empty>No shipments with resolved booking dates.</Empty>}
    {rows.length > 0 && <details className="chart-data">
      <summary>Monthly values</summary>
      <TableScroll label="Monthly chart values"><table className="metric-table">
        <thead><tr><th scope="col">Month</th><th scope="col">Revenue</th><th scope="col">Gross profit</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.name}><th scope="row">{row.label}</th><td>{money(row.revenue, scale)}</td><td>{money(row.profit, scale)}</td></tr>)}</tbody>
      </table></TableScroll>
    </details>}
    {unresolved > 0 && <p className="chart-note">{unresolved} active jobs have unresolved booking dates and are omitted from this chart.</p>}
  </Panel>
}

function Comparison({ rows, selected, scale, grouping }: {
  rows: Group[]; selected: PerformanceMetric; scale: number; grouping: 'zone' | 'branch'
}) {
  const data = [...rows].sort((a, b) => (b[selected] ?? -Infinity) - (a[selected] ?? -Infinity))
  if (!rows.length || data.every(row => row[selected] === null)) return <Empty>No values for this selection.</Empty>
  return <div className="chart-box chart-comparison" style={{ height: Math.max(180, rows.length * 31 + 44) }} role="img" aria-label={metricLabels[selected] + ' by ' + grouping}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart accessibilityLayer={false} data={data} layout="vertical" margin={{ top: 2, right: 22, bottom: 0, left: 2 }}>
        <CartesianGrid stroke="#e6ecf3" horizontal={false} strokeDasharray="4 4" />
        <XAxis type="number" domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} tickFormatter={val => performanceValue(selected, val, scale, true)} axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 11 }} />
        <YAxis dataKey="name" type="category" width={grouping === 'zone' ? 55 : 98} axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 12 }} />
        <Tooltip formatter={value => performanceValue(selected, typeof value === 'number' ? value : null, scale)} cursor={{ fill: '#f0f5fa' }} />
        <ReferenceLine x={0} stroke="#53647b" />
        <Bar dataKey={selected} name={metricLabels[selected]} fill="#285d9e" maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export function Overview({ records, scale, asOf }: { records: Shipment[]; scale: number; asOf: string }) {
  const total = summarize(records)
  const cards = [
    { label: 'Total revenue', value: compactMoney(total.revenue, scale), exact: money(total.revenue, scale), detail: 'INR · eligible shipments' },
    { label: 'Gross profit', value: compactMoney(total.profit, scale), exact: money(total.profit, scale), detail: 'Revenue less cost' },
    { label: 'GP margin', value: metric(total.margin, '%'), detail: 'Gross profit ÷ revenue' },
    { label: 'Eligible jobs', value: integer.format(total.jobs), detail: 'Unique active shipments' },
    { label: 'Avg. payment days', value: metric(total.avgDays, ' d'), detail: integer.format(total.paid) + ' valid paid jobs' },
  ]
  const queue = exceptions(records, asOf)
  const zones = grouped(records, 'zone').sort((a, b) => (b.revenue ?? -Infinity) - (a.revenue ?? -Infinity))
  return <>
    {!records.length && <p className="notice" role="status">No shipments match these filters. Reset the filters to see all active jobs.</p>}
    <div className="kpis">{cards.map(card => <article className="kpi" key={card.label}>
      <h2>{card.label}</h2>
      <strong title={card.exact} aria-label={card.exact}>{card.value}</strong>
      <p>{card.detail}</p>
    </article>)}</div>
    <Panel title="Exceptions to review"
      detail={records.length ? integer.format(new Set(queue.map(item => item.shipment.id)).size) + ' unique affected jobs · As of ' + dateLabel(asOf) : 'No shipments in this selection'}
      action={records.length > 0 && <a className="text-button" href="#exceptions">Open queue <ArrowRight size={15} /></a>}>
      {records.length > 0 && <div className="exception-summary">{(['overdue', 'unbilled', 'margin'] as const).map(type => <a key={type} href={'#exceptions/' + type}>
        <span>{categories[type]}</span>
        <strong>{integer.format(queue.filter(entry => entry.category === type).length)}</strong>
        <ArrowRight size={14} className="exception-arrow" />
      </a>)}</div>}
    </Panel>
    <div className="chart-grid">
      <Trend records={records} scale={scale} />
      <Panel title="Zone scorecard" detail="Ranked by revenue" action={<a className="text-button" href="#performance">View performance <ArrowRight size={15} /></a>}>
        {zones.length ? <TableScroll label="Zone scorecard"><table className="metric-table zone-scorecard">
          <thead><tr><th scope="col">Zone</th><th scope="col" className="numeric">Revenue</th><th scope="col" className="numeric">GP %</th><th scope="col" className="numeric">Jobs</th></tr></thead>
          <tbody>{zones.map(zone => <tr key={zone.name}><th scope="row">{zone.name}</th>
            <td className="numeric" title={money(zone.revenue, scale)} aria-label={money(zone.revenue, scale)}>{compactMoney(zone.revenue, scale)}</td>
            <td className={zone.margin !== null && zone.margin < 0 ? 'numeric negative' : 'numeric'}>{metric(zone.margin, '%')}</td>
            <td className="numeric">{integer.format(zone.jobs)}</td>
          </tr>)}</tbody>
        </table></TableScroll> : <Empty>No zones in this selection.</Empty>}
      </Panel>
    </div>
  </>
}

export function Performance({ records, scale, salespeople = false, onZone }: {
  records: Shipment[]; scale: number; salespeople?: boolean; onZone?: (zone: string) => void
}) {
  const [view, setView] = useState<'zone' | 'branch'>('zone')
  const [visual, setVisual] = useState<PerformanceMetric>('revenue')
  const [sort, setSort] = useState<{ key: PerformanceMetric | 'name'; desc: boolean }>({ key: 'revenue', desc: true })
  const rows = grouped(records, salespeople ? 'salesperson' : view)
  const sorted = [...rows].sort((a,b) => {
    if (sort.key === 'name') return a.name.localeCompare(b.name) * (sort.desc ? -1 : 1)
    const first = a[sort.key], second = b[sort.key]
    if (first === null) return second === null ? a.name.localeCompare(b.name) : 1
    if (second === null) return -1
    return (first - second) * (sort.desc ? -1 : 1) || a.name.localeCompare(b.name)
  })
  const title = salespeople ? 'Salesperson ranking' : view === 'branch' ? 'Branch performance' : 'Zone performance'
  const sortBy = (key: typeof sort.key) => setSort({ key, desc: sort.key === key ? !sort.desc : key !== 'name' })
  return <>
    {!salespeople && <div className="segmented" role="group" aria-label="Group performance by">
        <button aria-pressed={view === 'zone'} onClick={() => setView('zone')}>Zones</button>
        <button aria-pressed={view === 'branch'} onClick={() => setView('branch')}>Branches</button>
      </div>}
    <Panel title={title} detail={sort.key === 'name' ? 'Sorted by name' : 'Sorted by ' + metricLabels[sort.key].toLowerCase()}>
      {sorted.length ? <TableScroll label={title}><table className="metric-table"><thead><tr>
        <SortHeader name={salespeople ? 'Salesperson' : view === 'zone' ? 'Zone' : 'Branch'} selected={sort.key === 'name'} descending={sort.desc} onClick={() => sortBy('name')} />
        {(salespeople || view === 'branch') && <th scope="col">{salespeople ? 'Branch' : 'Zone'}</th>}
        {(Object.keys(metricLabels) as PerformanceMetric[]).map(key => <SortHeader key={key} name={metricLabels[key]} numeric selected={sort.key === key} descending={sort.desc} onClick={() => sortBy(key)} />)}
      </tr></thead><tbody>{sorted.map(row => <tr key={row.name + '|' + row.context}>
        <th scope="row">{!salespeople && view === 'zone' && onZone ? <button className="text-button" onClick={() => { onZone(row.name); setView('branch') }}>{row.name}<ArrowRight size={13} /></button> : row.name}</th>
        {(salespeople || view === 'branch') && <td>{row.context}</td>}
        {(Object.keys(metricLabels) as PerformanceMetric[]).map(key => <td key={key} className={row[key] !== null && row[key] < 0 ? 'numeric negative' : 'numeric'}>{performanceValue(key, row[key], scale)}</td>)}
      </tr>)}</tbody></table></TableScroll> : <Empty>No shipments match these filters.</Empty>}
    </Panel>
    {!salespeople && rows.length > 0 && <Panel title={title + ' chart'} action={
        <label className="inline-field">Chart metric<select aria-label="Chart metric" value={visual} onChange={e => setVisual(e.currentTarget.value as PerformanceMetric)}>
          {Object.entries(metricLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>}>
        <Comparison rows={rows} selected={visual} scale={scale} grouping={view} />
      </Panel>}
  </>
}

const amountLabels: Record<Category, string> = { margin: 'Gross loss', overdue: 'Shipment revenue', unbilled: 'Shipment revenue' }
export function ExceptionView({ records, scale, asOf, initial }: { records: Shipment[]; scale: number; asOf: string; initial?: Category }) {
  const [category, setCategory] = useState<Category | ''>(initial ?? '')
  const [query, setQuery] = useState('')
  const searchField = useRef<HTMLInputElement>(null)
  const all = exceptions(records, asOf)
  const rows = all.filter(item => (!category || item.category === category) &&
    [item.shipment.id, item.shipment.branch, item.shipment.salesperson].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a, b) => category === 'margin' ? (a.amount ?? 0) - (b.amount ?? 0) : (b.age ?? -1) - (a.age ?? -1))
  const impacts = (['overdue', 'unbilled', 'margin'] as const).map(key => {
    const matches = all.filter(item => item.category === key)
    const values = matches.flatMap(item => item.amount === null ? [] : [item.amount])
    return { key, matches, value: values.length ? values.reduce((sum, amount) => sum + amount, 0) : null }
  })
  return <>
    <div className="exception-cards" role="group" aria-label="Exception categories">
      {impacts.map(({ key, matches, value }) => <button type="button" className="panel mini-card queue-card" key={key}
        aria-pressed={category === key} aria-label={categories[key] + ', ' + integer.format(matches.length) + ' jobs'}
        onClick={() => setCategory(category === key ? '' : key)}>
        <span>{categories[key]}</span><strong>{integer.format(matches.length)}</strong>
        {value !== null && <small>{amountLabels[key]} · {money(value, scale)}</small>}
      </button>)}
    </div>
    <Panel title="Exception queue" detail={rows.length + ' exception occurrences across ' + new Set(rows.map(item => item.shipment.id)).size + ' unique jobs · As of ' + dateLabel(asOf)}>
      <div className="toolbar">
        <label>Search exceptions<input ref={searchField} type="search" placeholder="Job, branch or salesperson" value={query} onChange={e => setQuery(e.target.value)} /></label>
        {(category || query) && <button className="text-button" onClick={() => { setCategory(''); setQuery(''); searchField.current?.focus() }}>Clear queue filters</button>}
      </div>
      <p className="queue-note">Exposure uses shipment revenue. Outstanding invoice balances are unavailable.</p>
      {rows.length ? <TableScroll label="Exception queue"><table><thead><tr>{['Job', 'Branch / salesperson', 'Exception', 'Amount (INR)', 'Invoice age'].map(item => <th key={item} scope="col">{item}</th>)}</tr></thead>
        <tbody>{rows.map((item: Exception) => <tr key={item.shipment.id + item.category}>
          <th scope="row">{item.shipment.id}</th><td>{item.shipment.branch}<small>{item.shipment.salesperson}</small></td>
          <td><span className={'tag ' + item.category}>{categories[item.category]}</span></td>
          <td className="numeric">{money(item.amount, scale)}<small>{amountLabels[item.category]}</small></td><td>{item.age === null ? '—' : item.age + ' d'}</td>
        </tr>)}</tbody></table></TableScroll> : <Empty>{category || query ? 'No exceptions match this selection.' : 'No exceptions for the selected shipments.'}</Empty>}
    </Panel>
  </>
}
