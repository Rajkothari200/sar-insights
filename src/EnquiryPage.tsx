import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarClock, Pencil, Plus } from 'lucide-react'
import { Empty, Panel, TableScroll } from './components'
import { changeStage, initialDraft, loadEnquiries, localDay, modes, queue, saveEnquiry, stages, STORAGE_KEY, units, validate } from './crm'
import type { Draft, Enquiry, Queue, Stage } from './crm'
import { dateLabel } from './format'

const queueLabels: Queue[] = ['Overdue', 'Due today', 'Upcoming']
const textLabels: [keyof Draft, string][] = [['customer', 'Customer'], ['contact', 'Contact'], ['origin', 'Origin'], ['destination', 'Destination']]

export function CRM() {
  const [initial] = useState(() => loadEnquiries({ getItem: key => window.localStorage.getItem(key) }))
  const [items, setItems] = useState(initial.items)
  const [today, setToday] = useState(localDay)
  const [warning, setWarning] = useState(initial.recovered ? 'Some saved entries could not be read. Valid entries are shown below.' : '')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [id, setId] = useState<string>()
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({})
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState<Stage | ''>('')
  const [due, setDue] = useState<Queue | ''>('')
  const firstField = useRef<HTMLInputElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const formTrigger = useRef<HTMLButtonElement>(null)
  const createButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const refresh = () => setToday(localDay())
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])

  function persist(next: Enquiry[]) {
    setItems(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      setWarning('')
    } catch {
      setWarning('Browser storage is unavailable. The latest changes may be lost when you leave.')
    }
  }

  function open(trigger: HTMLButtonElement, item?: Enquiry) {
    formTrigger.current = trigger
    const values = item ? Object.fromEntries(Object.keys(initialDraft).map(key => [key, item[key as keyof Draft]])) as Draft : { ...initialDraft }
    setId(item?.id)
    setErrors({})
    setDraft(values)
    requestAnimationFrame(() => firstField.current?.focus())
  }

  function close() {
    setDraft(null)
    requestAnimationFrame(() => {
      const target = formTrigger.current?.isConnected ? formTrigger.current : createButton.current
      target?.focus()
    })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    const invalid = validate(draft)
    setErrors(invalid)
    const first = Object.keys(invalid)[0]
    if (first) {
      document.getElementById('enquiry-' + first)?.focus()
      return
    }
    persist(saveEnquiry(items, draft, id))
    close()
  }

  function field(key: keyof Draft, label: string, control: React.ReactNode) {
    return <label key={key} htmlFor={'enquiry-' + key}>{label}{control}
      {errors[key] && <small role="alert" className="negative" id={'error-' + key}>{errors[key]}</small>}
    </label>
  }
  const props = (key: keyof Draft) => ({
    'aria-label': Object.fromEntries([...textLabels, ['mode','Mode'], ['unit','Volume unit'], ['volume','Expected volume'], ['followUp','Follow-up date']])[key],
    id: 'enquiry-' + key, name: key, value: draft?.[key] ?? '', required: true,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? 'error-' + key : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft(current => current && ({ ...current, [key]: event.target.value })),
  })
  const shown = items.filter(item => (!stage || item.stage === stage) && (!due || queue(item, today) === due) &&
    [item.customer, item.contact, item.origin, item.destination].some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a,b) => a.followUp.localeCompare(b.followUp))

  return <>
    <div className="crm-intro">
      <div className="notice"><CalendarClock size={18} /><p>Enquiries are saved in this browser. Use fictional contact details in the demo.</p></div>
      <button ref={createButton} className="primary" type="button" onClick={event => open(event.currentTarget)} disabled={Boolean(draft)}><Plus size={16} /> New enquiry</button>
    </div>
    {warning && <p role="status" className="notice warning">{warning}</p>}
    <div className="exception-cards">{queueLabels.map(label => <button key={label} aria-pressed={due === label} className="panel mini-card queue-card" onClick={() => setDue(due === label ? '' : label)}><span>{label}</span><strong>{items.filter(item => queue(item, today) === label).length}</strong></button>)}</div>
    {draft && <Panel title={id ? 'Edit enquiry' : 'New enquiry'}>
      <form className="enquiry-form" noValidate onSubmit={submit}>
        <div className="form-grid">
          {textLabels.slice(0, 2).map(([key, label]) => field(key, label, <input {...props(key)} ref={key === 'customer' ? firstField : undefined} maxLength={120} />))}
          {field('mode', 'Mode', <select {...props('mode')}>{modes.map(mode => <option key={mode}>{mode}</option>)}</select>)}
          {textLabels.slice(2).map(([key, label]) => field(key, label, <input {...props(key)} maxLength={80} />))}
          {field('volume','Expected volume', <input {...props('volume')} type="number" inputMode="decimal" min="0" step="any" />)}
          {field('unit','Volume unit', <select {...props('unit')}>{units.map(unit => <option key={unit}>{unit}</option>)}</select>)}
          {field('followUp','Follow-up date', <input {...props('followUp')} type="date" />)}
        </div>
        <div className="form-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" type="submit">Save enquiry</button></div>
      </form>
    </Panel>}
    <Panel title="Enquiries" detail={shown.length + ' of ' + items.length + ' enquiries'}>
      <div className="toolbar">
        <label>Search enquiries<input ref={searchField} type="search" placeholder="Customer, contact or route" value={search} onChange={e => setSearch(e.target.value)} /></label>
        <label>Stage<select aria-label="Stage filter" value={stage} onChange={e => setStage(e.target.value as Stage | '')}><option value="">All stages</option>{stages.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Follow-up<select aria-label="Follow-up filter" value={due} onChange={e => setDue(e.target.value as Queue | '')}><option value="">All follow-ups</option>{[...queueLabels, 'Closed'].map(value => <option key={value}>{value}</option>)}</select></label>
        {(search || stage || due) && <button className="text-button" onClick={() => { setSearch(''); setStage(''); setDue(''); searchField.current?.focus() }}>Clear enquiry filters</button>}
      </div>
      {shown.length ? <TableScroll label="Enquiries"><table><thead><tr>{['Customer', 'Route', 'Expected volume', 'Follow-up', 'Stage', 'Actions'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{shown.map(item => {
          const status = queue(item, today)
          return <tr key={item.id}><th scope="row">{item.customer}<small>{item.contact}</small></th><td>{item.origin} → {item.destination}<small>{item.mode}</small></td>
            <td>{item.volume} {item.unit}</td><td>{dateLabel(item.followUp)}<small className={status === 'Overdue' ? 'negative' : ''}>{status}</small></td>
            <td><select aria-label={'Stage for ' + item.customer} value={item.stage} onChange={e => persist(changeStage(items, item.id, e.target.value as Stage))}>{stages.map(value => <option key={value}>{value}</option>)}</select></td>
            <td><button type="button" className="text-button" onClick={event => open(event.currentTarget, item)} aria-label={'Edit ' + item.customer} disabled={Boolean(draft)}><Pencil size={15} /> Edit</button></td></tr>
        })}</tbody></table></TableScroll> : <Empty>{items.length ? 'No enquiries match this selection.' : 'No enquiries yet. Add one to start tracking follow-ups.'}</Empty>}
    </Panel>
  </>
}
