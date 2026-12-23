import { Component, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Building2, ChevronRight, ClipboardCheck, LayoutDashboard, Menu, Package, TriangleAlert, Users, X } from 'lucide-react'
import initialData from 'virtual:sar-data'
import { categories, filterOptions, filterShipments, UNKNOWN_MONTH, updateFilter } from './analytics'
import type { Category, Filters } from './analytics'
import { readAssessment } from './assessment'
import type { Bundle } from './data'
import { CRM } from './EnquiryPage'
import { ExceptionView, Filterbar, Overview, Performance } from './Dashboard'
import { dateLabel, monthLabel } from './format'
import { Quality } from './Quality'
import './style.css'

const pages = {
  overview: { label: 'Overview', title: 'Shipment overview', detail: '', icon: LayoutDashboard, group: 'Performance' },
  performance: { label: 'Zone & Branch', title: 'Zone & branch performance', detail: 'Compare contribution and profitability across the network.', icon: Building2, group: 'Performance' },
  salespeople: { label: 'Salespeople', title: 'Salesperson performance', detail: 'Rank contribution by revenue, gross profit, margin or job count.', icon: Users, group: 'Performance' },
  exceptions: { label: 'Exceptions', title: 'Shipment exceptions', detail: 'Review shipments that need operational or financial follow-up.', icon: TriangleAlert, group: 'Performance' },
  quality: { label: 'Data Quality', title: 'Data quality report', detail: 'See what changed between the raw input and the dashboard totals.', icon: ClipboardCheck, group: 'Operations' },
  crm: { label: 'Enquiry CRM', title: 'Enquiry tracker', detail: 'Log new enquiries and follow up as they move through the sales pipeline.', icon: Users, group: 'Operations' },
}
type Page = keyof typeof pages
function readPage() {
  const [path, slug] = location.hash.slice(1).split('/')
  const page = Object.hasOwn(pages, path) ? path as Page : 'overview'
  const category = Object.hasOwn(categories, slug ?? '') ? slug as Category : undefined
  return { page, category }
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main className="fatal"><h1>SAR Insights could not load</h1><p>Reload the page to try again.</p><button className="primary" onClick={() => location.reload()}>Reload</button></main>
    return this.props.children
  }
}

function App() {
  const [{ page, category }, setRoute] = useState(readPage)
  const [assessment, setAssessment] = useState<Bundle>()
  const [importError, setImportError] = useState('')
  const [importing, setImporting] = useState(false)
  const data = assessment ?? initialData
  const showingAssessment = Boolean(assessment) || import.meta.env.MODE === 'assessment'

  async function importAssessment(file: File) {
    setImporting(true)
    setImportError('')
    try {
      setAssessment(await readAssessment(file))
      setFilters({})
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Could not read the assessment file.')
    } finally {
      setImporting(false)
    }
  }

  const [filters, setFilters] = useState<Filters>({})
  const [menu, setMenu] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const navigation = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    const onHash = () => {
      setRoute(readPage())
      setMenu(false)
      requestAnimationFrame(() => {
        window.scrollTo(0, 0)
        heading.current?.focus({ preventScroll: true })
      })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  function toggleMenu() {
    if (menu) {
      setMenu(false)
      return
    }
    setMenu(true)
    requestAnimationFrame(() => navigation.current?.querySelector<HTMLAnchorElement>('[aria-current]')?.focus())
  }

  function closeMenuOnEscape(event: React.KeyboardEvent) {
    if (event.key === 'Escape' && menu) {
      setMenu(false)
      menuButton.current?.focus()
    }
  }

  const current = pages[page]
  const analytics = current.group === 'Performance'
  const records = filterShipments(data.shipments, filters)
  const months = filterOptions(data.shipments, 'month', {}).filter(value => value !== UNKNOWN_MONTH)
  const period = filters.month ? monthLabel(filters.month) : [months[0], months.at(-1)].flatMap((value, i) =>
    value && (i === 0 || value !== months[0]) ? [monthLabel(value)] : []).join(' – ')
  return <div className="app-shell" onKeyDown={closeMenuOnEscape}>
    <a href="#main" className="skip-link" onClick={event => { event.preventDefault(); main.current?.focus() }}>Skip to content</a>
    <aside className={'sidebar' + (menu ? ' menu-open' : '')}>
      <a className="brand" href="#overview" onClick={() => { setMenu(false); if (location.hash === '#overview') heading.current?.focus() }}><span className="brand-mark"><Package size={23} strokeWidth={2.1} /></span><span><strong>SAR Insights</strong><small>Logistics intelligence</small></span></a>
      <nav ref={navigation} aria-label="Main navigation" id="primary-nav">{['Performance','Operations'].map(group => <div className="nav-group" key={group}>
        <p>{group}</p>{(Object.keys(pages) as Page[]).filter(key => pages[key].group === group).map(key => {
          const Icon = pages[key].icon
          return <a href={'#' + key} key={key} aria-current={key === page ? 'page' : undefined} onClick={() => { setMenu(false); if (location.hash === '#' + key) heading.current?.focus() }}><Icon size={17} />{pages[key].label}</a>
        })}
      </div>)}</nav>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumbs">
        <button type="button" ref={menuButton} className="menu-toggle" aria-label={menu ? 'Close navigation' : 'Open navigation'} aria-controls="primary-nav" aria-expanded={menu} onClick={toggleMenu}>{menu ? <X size={20} /> : <Menu size={20} />}</button>
        <span>{current.group}</span><ChevronRight size={13} /><strong>{current.label}</strong>
      </div>{!showingAssessment && <span className="dataset-label"><span className="dataset-dot" />{data.demo ? 'Fictional demo data' : 'Private source workbook'}</span>}</header>
      <main className="content" id="main" ref={main} tabIndex={-1}>
        <div className="page-title">
          <h1 ref={heading} tabIndex={-1}>{current.title}</h1>
          {page === 'overview' ? <p>{showingAssessment && <span>Assessment workbook · </span>}{period && 'Bookings · ' + period + ' · '}Snapshot {dateLabel(data.asOf)}</p> : <p>{current.detail}</p>}
        </div>
        {initialData.demo && page === 'overview' && <details className="assessment-import" open={assessment ? true : undefined}>
          <summary>Open assessment data</summary>
          <p>Choose the JSON attachment supplied to authorized reviewers. It stays in this tab and clears on reload.</p>
          <label>Assessment JSON <input type="file" accept=".json,application/json" disabled={importing} onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void importAssessment(file)
          }} /></label>
          {importError && <p role="alert">{importError}</p>}
          {assessment && <button type="button" className="text-button" disabled={importing} onClick={() => {
            setAssessment(undefined)
            setFilters({})
            setImportError('')
          }}>Return to fictional demo</button>}
        </details>}
        {analytics && <Filterbar records={data.shipments} filters={filters} onChange={(key, value) => setFilters(prev => updateFilter(data.shipments, prev, key, value))} onReset={() => setFilters({})} />}
        {page === 'overview' && <Overview records={records} scale={data.scale} asOf={data.asOf} />}
        {page === 'performance' && <Performance key="performance" records={records} scale={data.scale} onZone={zone => setFilters(prev => updateFilter(data.shipments, prev, 'zone', zone))} />}
        {page === 'salespeople' && <Performance key="salespeople" records={records} scale={data.scale} salespeople />}
        {page === 'exceptions' && <ExceptionView key={category ?? 'all'} records={records} scale={data.scale} asOf={data.asOf} initial={category} />}
        {page === 'quality' && <Quality data={data} assessment={showingAssessment} />}
        {page === 'crm' && <CRM />}
      </main>
    </div>
  </div>
}

createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>)
