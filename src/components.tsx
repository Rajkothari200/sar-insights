import { ArrowDown, ArrowUp, Inbox } from 'lucide-react'
import type { ReactNode } from 'react'

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty"><Inbox size={25} aria-hidden="true" /><p>{children}</p></div>
}

export function Panel({ title, detail, action, children }: { title: string; detail?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel">
    <div className="panel-heading"><div><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>
    {children}
  </section>
}

export function SortHeader({ name, selected, descending, onClick, numeric = false }: {
  name: string; selected: boolean; descending: boolean; numeric?: boolean; onClick: () => void
}) {
  const Icon = descending ? ArrowDown : ArrowUp
  return <th scope="col" className={numeric ? 'numeric' : undefined} aria-sort={selected ? descending ? 'descending' : 'ascending' : undefined}>
    <button className="table-sort" onClick={onClick}>{name}{selected && <Icon size={13} aria-hidden="true" />}</button>
  </th>
}

export function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="table-scroll" role="region" aria-label={label} tabIndex={0}>{children}</div>
}
