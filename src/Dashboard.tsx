import { useState } from 'react'
import { ArrowRight, Banknote, Boxes, CalendarClock, ChartNoAxesCombined, CircleHelp, Percent, RotateCcw, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { categories, exceptions, filterKeys, filterOptions, grouped, summarize, UNKNOWN_MONTH } from './analytics'
import type { Category, Exception, FilterKey, Filters, Group, Shipment } from './analytics'
import { Empty, Panel, SortHeader } from './components'
import { compactMoney, dateLabel, integer, metric, money, monthLabel } from './format'

const filterLabels = { month: 'Month', zone: 'Zone', branch: 'Branch', salesperson: 'Salesperson', mode: 'Mode', direction: 'Direction' }
const filterPlaceholders = { month: 'All months', zone: 'All zones', branch: 'All branches', salesperson: 'All salespeople', mode: 'All modes', direction: 'All directions' }

export function Filterbar({ records, filters, onChange, onReset }: {
  records: Shipment[]; filters: Filters; onChange: (key: FilterKey, value: string) => void; onReset: () => void
}) {
  return <section className="filterbar" aria-label="Shipment filters">
    <div className="filter-heading"><div><SlidersHorizontal size={15} /><strong>Filters</strong><span>Booking month</span></div>
      <button className="text-button" onClick={onReset} disabled={!Object.values(filters).some(Boolean)}><RotateCcw size={14} /> Reset filters</button>
    </div>
    <div className="filters">{filterKeys.map(key => <label key={key}>{filterLabels[key]}
      <select aria-label={filterLabels[key]} value={filters[key] ?? ''} onChange={e => onChange(key, e.currentTarget.value)}>
        <option value="">{filterPlaceholders[key]}</option>
        {filterOptions(records, key, filters).map(value => <option key={value} value={value}>{key === 'month' ? monthLabel(value) : value}</option>)}
      </select>
    </label>)}</div>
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
        <BarChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 5 }} barGap={5}>
          <CartesianGrid stroke="#e6ecf3" vertical={false} strokeDasharray="4 4" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 11 }} tickMargin={11} />
          <YAxis domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} tickFormatter={val => compactMoney(val, scale)} tick={{ fill: '#526279', fontSize: 11 }} axisLine={false} tickLine={false} width={68} />
          <Tooltip formatter={value => money(typeof value === 'number' ? value : null, scale)} cursor={{ fill: '#f0f5fa' }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill="#285d9e" maxBarSize={32} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="profit" name="Gross profit" fill="#159788" maxBarSize={32} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div> : <Empty>No shipments with resolved booking dates.</Empty>}
    {unresolved > 0 && <p className="chart-note">{unresolved} active jobs have unresolved booking dates and are omitted from this chart.</p>}
  </Panel>
}

function Comparison({ rows, selected, scale, compact = false }: {
  rows: Group[]; selected: PerformanceMetric; scale: number; compact?: boolean
}) {
  const data = [...rows].sort((a, b) => (b[selected] ?? -Infinity) - (a[selected] ?? -Infinity))
  if (!rows.length || data.every(row => row[selected] === null)) return <Empty>No values for this selection.</Empty>
  return <div className={'chart-box' + (compact ? '' : ' chart-comparison')} style={compact ? {} : { height: Math.max(230, rows.length * 32 + 45) }} role="img" aria-label={metricLabels[selected] + ' by ' + (compact ? 'zone' : 'selected grouping')}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} layout="vertical" margin={{ top: 2, right: 22, bottom: 0, left: 2 }}>
        <CartesianGrid stroke="#e6ecf3" horizontal={false} strokeDasharray="4 4" />
        <XAxis type="number" domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} tickFormatter={val => performanceValue(selected, val, scale, true)} axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 11 }} />
        <YAxis dataKey="name" type="category" width={compact ? 50 : 105} axisLine={false} tickLine={false} tick={{ fill: '#526279', fontSize: 12 }} />
        <Tooltip formatter={value => performanceValue(selected, typeof value === 'number' ? value : null, scale)} cursor={{ fill: '#f0f5fa' }} />
        <Bar dataKey={selected} name={metricLabels[selected]} fill="#285d9e" radius={[3, 3, 3, 3]} maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>
}

export function Overview({ records, scale, asOf }: { records: Shipment[]; scale: number; asOf: string }) {
  const total = summarize(records)
  const cards = [
    { label: 'Total revenue', value: compactMoney(total.revenue, scale), exact: money(total.revenue, scale), icon: Banknote, tone: 'blue', detail: 'INR · active jobs', help: 'Sum of converted revenue for active jobs with both revenue and cost.' },
    { label: 'Gross profit', value: compactMoney(total.profit, scale), exact: money(total.profit, scale), icon: ChartNoAxesCombined, tone: 'teal', detail: 'Revenue less cost', help: 'Sum of converted revenue less cost for the finance-eligible cohort.' },
    { label: 'GP margin', value: metric(total.margin, '%'), icon: Percent, tone: 'teal', detail: 'Weighted by revenue', help: 'Total gross profit divided by total eligible revenue.' },
    { label: 'Eligible jobs', value: integer.format(total.jobs), icon: Boxes, tone: 'blue', detail: 'Unique active shipments', help: 'Count of distinct job references after duplicate, quarantine and cancellation rules.' },
    { label: 'Avg. payment days', value: metric(total.avgDays, ' d'), icon: CalendarClock, tone: 'sand', detail: integer.format(total.paid) + ' valid paid jobs', help: 'Mean of valid calendar-day intervals from invoice to payment.' },
  ]
  const queue = exceptions(records, asOf)
  return <>
    <div className="kpis">{cards.map(card => <article className="kpi" key={card.label}>
      <div className="kpi-top"><span className={'icon-tile ' + card.tone}><card.icon size={17} /></span>
        <span className="tip" tabIndex={0} aria-label={card.help}><CircleHelp size={15} /><span className="tip-body" role="tooltip">{card.help}</span></span>
      </div>
      <h2>{card.label}</h2>
      <strong title={card.exact} aria-label={card.exact}>{card.value}</strong>
      <p>{card.detail}</p>
    </article>)}</div>
    <div className="chart-grid">
      <Trend records={records} scale={scale} />
      <Panel title="Revenue by zone" detail="Active shipment revenue in INR" action={<a className="text-button" href="#performance">View zones <ArrowRight size={15} /></a>}>
        <Comparison rows={grouped(records, 'zone')} selected="revenue" scale={scale} compact />
      </Panel>
    </div>
    <Panel title="Exceptions to review" detail={integer.format(new Set(queue.map(item => item.shipment.id)).size) + ' unique affected jobs • As of ' + dateLabel(asOf)}
      action={<a className="text-button" href="#exceptions">View exceptions <ArrowRight size={15} /></a>}>
      <div className="exception-summary">{(Object.keys(categories) as Category[]).map(type => <a key={type} href={'#exceptions/' + type}>
        <span className={'icon-tile ' + type}><TriangleAlert size={16} /></span>
        <span>{categories[type]}<strong>{integer.format(queue.filter(entry => entry.category === type).length)}</strong></span>
        <ArrowRight size={14} className="exception-arrow" />
      </a>)}</div>
    </Panel>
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
    {!salespeople && <>
      <div className="segmented" aria-label="Group performance by">
        <button aria-pressed={view === 'zone'} onClick={() => setView('zone')}>Zones</button>
        <button aria-pressed={view === 'branch'} onClick={() => setView('branch')}>Branches</button>
      </div>
      <Panel title={title} detail="Compare the selected metric across the current filters" action={
        <label className="inline-field">Chart metric<select aria-label="Chart metric" value={visual} onChange={e => setVisual(e.currentTarget.value as PerformanceMetric)}>
          {Object.entries(metricLabels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>}>
        <Comparison rows={rows} selected={visual} scale={scale} />
      </Panel>
    </>}
    <Panel title={salespeople ? title : 'Performance breakdown'} detail={sorted.length + (salespeople ? ' salesperson and branch groups' : ' groups')}>
      {sorted.length ? <div className="table-scroll"><table><thead><tr>
        <SortHeader name={salespeople ? 'Salesperson' : view === 'zone' ? 'Zone' : 'Branch'} selected={sort.key === 'name'} descending={sort.desc} onClick={() => sortBy('name')} />
        {(salespeople || view === 'branch') && <th scope="col">{salespeople ? 'Branch' : 'Zone'}</th>}
        {(Object.keys(metricLabels) as PerformanceMetric[]).map(key => <SortHeader key={key} name={metricLabels[key]} selected={sort.key === key} descending={sort.desc} onClick={() => sortBy(key)} />)}
      </tr></thead><tbody>{sorted.map(row => <tr key={row.name + '|' + row.context}>
        <th scope="row">{!salespeople && view === 'zone' && onZone ? <button className="text-button" onClick={() => { onZone(row.name); setView('branch') }}>{row.name}<ArrowRight size={13} /></button> : row.name}</th>
        {(salespeople || view === 'branch') && <td>{row.context}</td>}
        {(Object.keys(metricLabels) as PerformanceMetric[]).map(key => <td key={key} className={row[key] !== null && row[key] < 0 ? 'numeric negative' : 'numeric'}>{performanceValue(key, row[key], scale)}</td>)}
      </tr>)}</tbody></table></div> : <Empty>No shipments match these filters.</Empty>}
    </Panel>
  </>
}

const details: Record<Category, string> = { margin: 'Converted cost exceeds revenue', overdue: 'No payment date recorded', unbilled: 'Delivered status with blank invoice date' }
export function ExceptionView({ records, scale, asOf, initial }: { records: Shipment[]; scale: number; asOf: string; initial?: Category }) {
  const [category, setCategory] = useState<Category | ''>(initial ?? '')
  const [query, setQuery] = useState('')
  const all = exceptions(records, asOf)
  const rows = all.filter(item => (!category || item.category === category) &&
    [item.shipment.id, item.shipment.branch, item.shipment.salesperson].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a,b) => (b.age ?? -1) - (a.age ?? -1))
  const impacts = (['margin','overdue','unbilled'] as const).map(key => {
    const matches = rows.filter(item => item.category === key)
    const values = matches.flatMap(item => item.amount === null ? [] : [item.amount])
    return { key, matches, value: values.length ? values.reduce((sum, amount) => sum + amount, 0) : null }
  })
  const amountLabels: Record<Category, string> = { margin: 'Gross loss', overdue: 'Shipment revenue', unbilled: 'Shipment revenue' }
  return <>
    <div className="exception-cards">{impacts.map(({ key, matches, value }) => <article className="panel mini-card" key={key}><span>{categories[key]}</span><strong>{matches.length}</strong><small>{amountLabels[key]} · {money(value, scale)}</small></article>)}</div>
    <Panel title="Exception queue" detail={rows.length + ' exception occurrences across ' + new Set(rows.map(item => item.shipment.id)).size + ' unique jobs · As of ' + dateLabel(asOf)}>
      <div className="toolbar">
        <label>Search exceptions<input type="search" placeholder="Job, branch or salesperson" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <label>Exception type<select aria-label="Exception type" value={category} onChange={e => setCategory(e.target.value as Category | '')}><option value="">All exception types</option>{Object.entries(categories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
      </div>
      {rows.length ? <div className="table-scroll"><table><thead><tr>{['Job', 'Branch / salesperson', 'Exception', 'INR amount', 'Age'].map(item => <th key={item} scope="col">{item}</th>)}</tr></thead>
        <tbody>{rows.map((item: Exception) => <tr key={item.shipment.id + item.category}>
          <th scope="row">{item.shipment.id}</th><td>{item.shipment.branch}<small>{item.shipment.salesperson}</small></td>
          <td><span className={'tag ' + item.category}>{categories[item.category]}</span><small>{details[item.category]}</small></td>
          <td className="numeric">{money(item.amount, scale)}</td><td>{item.age === null ? '—' : item.age + ' d'}</td>
        </tr>)}</tbody></table></div> : <Empty>No exceptions match this selection.</Empty>}
    </Panel>
  </>
}
