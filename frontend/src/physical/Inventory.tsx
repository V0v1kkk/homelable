import { useEffect, useRef, useState } from 'react'
import { X, Search, Plus } from 'lucide-react'
import { generateUUID } from '@/utils/uuid'
import { endpoint, wireAt, type Layout, type RecordCard } from './model'

export function Inventory({
  layout,
  initial,
  close,
  select,
  commit,
}: {
  layout: Layout
  initial: string
  close: () => void
  select: (id: string) => void
  commit: (l: Layout) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, search] = useState('')
  const [id, open] = useState(initial)
  const [editing, edit] = useState(false)
  const [draft, setDraft] = useState<RecordCard>()
  const records = draft ? [...(layout.records ?? []), draft] : (layout.records ?? [])
  const items = [...layout.panels, ...records]
  const hits = items.filter((item) => {
    const ports =
      'ports' in item
        ? item.ports
            .map((q) => [q.label, q.kind, wireAt(layout, q.id)?.label, wireAt(layout, q.id)?.note].join(' '))
            .join(' ')
        : ''
    return [item.name, item.notes, ports].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })
  const current = hits.find((item) => item.id === id) ?? hits[0]
  const device = layout.panels.find((p) => p.id === current?.id)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  function add() {
    const blank = { id: generateUUID(), name: 'New record', notes: '' }
    setDraft(blank)
    search('')
    open(blank.id)
    edit(true)
  }
  function focus(key: string) {
    select(key)
    close()
  }
  return (
    <dialog
      ref={ref}
      className="inventory"
      onCancel={close}
      aria-label="Inventory"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="book-head">
        <strong>Inventory</strong>
        <small>
          {layout.panels.length} devices · {records.length} records
        </small>
        <button title="Close inventory" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div className="book-grid">
        <div className="catalog">
          <label>
            <Search size={16} />
            <input
              aria-label="Search inventory"
              placeholder="Device, IP, port…"
              type="search"
              value={query}
              disabled={editing}
              onChange={(e) => {
                open('')
                search(e.target.value)
              }}
            />
          </label>
          <button disabled={editing || layout.patchOnly} onClick={add}>
            <Plus size={14} />
            Add record
          </button>
          {hits.map((item) => (
            <button
              disabled={editing}
              key={item.id}
              aria-current={current === item}
              onClick={() => open(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        {current ? (
          <article key={current.id}>
            {editing ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = new FormData(e.currentTarget)
                  const name = String(form.get('name')).trim() || current.name
                  const notes = String(form.get('notes'))
                  commit(
                    device
                      ? {
                          ...layout,
                          panels: layout.panels.map((p) => (p === device ? { ...p, name, notes } : p)),
                        }
                      : {
                          ...layout,
                          records: records.map((r) => (r === current ? { ...r, name, notes } : r)),
                        },
                  )
                  setDraft(undefined)
                  edit(false)
                  search('')
                  open(current.id)
                }}
              >
                <input name="name" aria-label="Name" defaultValue={current.name} maxLength={100} />
                <textarea name="notes" aria-label="Notes" rows={18} defaultValue={current.notes} />
                <button type="submit">Save</button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(undefined)
                    edit(false)
                  }}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <div className="book-actions">
                  {device && <button onClick={() => focus(device.id)}>Select device</button>}
                  {!layout.patchOnly && !device?.locked && <button onClick={() => edit(true)}>Edit</button>}
                  {!layout.patchOnly && !device && (
                    <button
                      onClick={() => {
                        if (confirm('Delete this record?'))
                          commit({ ...layout, records: records.filter((r) => r !== current) })
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <h2>{current.name}</h2>
                {device && (
                  <details>
                    <summary>
                      {device.ports.length} ports · {device.ports.filter((q) => wireAt(layout, q.id)).length}{' '}
                      patched
                    </summary>
                    {device.ports.map((q) => {
                      const w = wireAt(layout, q.id)
                      const other = w && endpoint(layout, w.from.portId === q.id ? w.to : w.from)
                      return (
                        <button className="port-row" key={q.id} onClick={() => focus(w?.id ?? q.id)}>
                          <b>{q.label}</b>
                          <small>{q.kind}</small>
                          <span style={{ color: w?.color }}>
                            {other ? w?.label + ' · ' + other.panel.name + ' / ' + other.port.label : '—'}
                          </span>
                        </button>
                      )
                    })}
                  </details>
                )}
                <Notes value={current.notes ?? ''} />
              </>
            )}
          </article>
        ) : (
          <article>No matches</article>
        )}
      </div>
    </dialog>
  )
}

// Notes are plain text. Only images bundled beside the standalone app are resolved.
function Notes({ value }: { value: string }) {
  const lines = value.split('\n')
  return lines.map((line, i) => {
    const image = line.match(/^!\[([^\]]*)\]\(\.\/([a-zA-Z0-9_-]+\.(?:png|jpe?g|webp))\)$/i)
    if (image) return <img key={i} alt={image[1]} src={'./' + image[2]} loading="lazy" />
    const title = line.match(/^#{1,6}\s+(.+)/)
    if (title) return <h3 key={i}>{title[1]}</h3>
    const label = line.match(/^- \*\*(.+?)\*\*\s*$/)
    if (label) return <h3 key={i}>{label[1]}</h3>
    return <p key={i}>{line.replace(/\*\*/g, '').replace(/^\s*- /, '• ')}</p>
  })
}
