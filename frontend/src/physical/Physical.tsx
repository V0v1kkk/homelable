import { useEffect, useRef, useState } from 'react'
import { ReactFlowProvider, useReactFlow } from '@xyflow/react'
import { Button } from '@/components/ui/button'
import { isTypingTarget } from '@/utils/keyboard'
import { DeviceInventoryModal } from '@/components/modals/DeviceInventoryModal'
import { scanApi } from '@/api/client'
import { useDesignStore } from '@/stores/designStore'
import { fetchPanel, local, usePhysical, type DevicePanel } from './store'
import { Inspector } from './Parts'
import { Lock, LockOpen, Trash2, Cable, Plus, Redo2, RotateCw, Undo2, X } from 'lucide-react'
import { generateUUID } from '@/utils/uuid'
import { Canvas, type Actions } from './Canvas'
import {
  locked,
  colors,
  endpoint,
  kinds,
  patch,
  remove,
  vacant,
  wireAt,
  type End,
  type Kind,
  type Layout,
  type Panel,
  type Wire,
} from './model'
import { Connector } from './Connector'
import './physical.css'

type Props = { openInventory: (id: string) => void }
function Editor({ openInventory }: Props) {
  const flow = useReactFlow()
  const [filter, setFilter] = useState('All')

  const layout = usePhysical((s) => s.layout)
  const setLayout = usePhysical((s) => s.change)
  const pick = usePhysical((s) => s.pick)
  const focus = usePhysical((s) => s.focus)
  const closePicker = () => usePhysical.setState({ pick: false })
  const [selected, setSelected] = useState('')
  const [pending, setPending] = useState<End>()
  const [message, setMessage] = useState('')

  const [past, setPast] = useState<Layout[]>([])
  const [future, setFuture] = useState<Layout[]>([])
  const start = useRef<Layout | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const panel = layout.panels.find(
    (p) =>
      p.id === selected || p.parts?.some((d) => d.id === selected) || p.ports.some((q) => q.id === selected),
  )
  const port = panel?.ports.find((q) => q.id === selected)
  const part = panel?.parts?.find((d) => d.id === selected)
  const fixed = !!panel && (layout.patchOnly || locked(panel, part ?? port))
  const wire = layout.wires.find((w) => w.id === selected)
  const current = wireAt(layout, selected)
  const source = pending && endpoint(layout, pending)

  function select(id: string) {
    setMessage('')
    setSelected(id)
    const target = layout.wires.find((w) => w.id === id)
    if (target && filter !== 'All' && (filter === 'Power') !== !!target.power) setFilter('All')
    setPending(undefined)
  }
  function remember(before: Layout) {
    setPast((h) => [...h.slice(-49), before])
    setFuture([])
  }
  function commit(next: Layout) {
    remember(layout)
    setLayout(next)
  }
  function deleteSelection() {
    if (!selected || fixed) return
    const name = port?.label ?? panel?.name
    if (!wire && !part && !confirm('Delete "' + name + '" and any attached cables?')) return
    commit(remove(layout, selected))
    select('')
  }
  useEffect(() => {
    function shortcuts(e: KeyboardEvent) {
      if (pick || document.querySelector('[role=dialog]') || isTypingTarget(e) || e.defaultPrevented) return
      if (e.key === 'Escape') select('')
      if (selected && !e.repeat && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault()
        deleteSelection()
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })
  function travel(back: boolean) {
    const stack = back ? past : future
    const next = stack.at(-1)
    if (!next) return
    if (back) {
      setPast(stack.slice(0, -1))
      setFuture([...future, layout])
    } else {
      setFuture(stack.slice(0, -1))
      setPast([...past, layout])
    }
    setLayout(next)
    select('')
  }
  function change(p: Panel, transient = false) {
    const next = { ...layout, panels: layout.panels.map((item) => (item.id === p.id ? p : item)) }
    if (transient) setLayout(next)
    else commit(next)
  }
  function connect(end: End) {
    if (!pending || pending.portId === end.portId) {
      select(end.portId)
      if (!wireAt(layout, end.portId) && !pending) setPending(end)
      return
    }
    const next = patch(layout, pending, end)
    if (next === layout) {
      setMessage('Port occupied. Choose a free socket.')
      return
    }
    commit(next)
    setFilter('All')
    select(next.wires[next.wires.length - 1].id)
  }
  const edit: Actions = {
    layout,
    filter,
    selected,
    pending,
    select,
    connect,
    change,
    begin: () => {
      start.current = layout
    },
    finish: () => {
      if (start.current) remember(start.current)
      start.current = null
    },
  }

  async function placeDevice(id: string) {
    if (layout.patchOnly) {
      setMessage('Unlock layout to place a device')
      closePicker()
      return
    }
    closePicker()
    const previous = layout.panels.find((p) => p.inventoryId === id)
    if (previous) {
      void flow.fitView({ nodes: [{ id: previous.id }], padding: 0.3 })
      select(previous.id)
      return
    }
    try {
      const device = await fetchPanel(id)
      if (usePhysical.getState().layout === layout) addPanel(device)
    } catch {
      setMessage('Could not load device')
    }
  }
  async function createDevice() {
    const name = window.prompt('Name for the new Inventory device')?.trim()
    if (!name) return
    try {
      const { data } = await scanApi.createPending({ hostname: name })
      await placeDevice(data.id)
    } catch {
      setMessage('Could not create Inventory device')
    }
  }
  function addPanel(device?: DevicePanel) {
    const rect = board.current?.getBoundingClientRect()
    if (!rect) return
    const center = flow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
    const model: Partial<DevicePanel> = { ...device }
    delete model.designs
    const p: Panel = {
      id: generateUUID(),
      name: device?.name ?? 'Symbol ' + (layout.panels.length + 1),
      x: center.x - 160,
      y: center.y - 120,
      width: 320,
      height: 240,
      ports: device?.ports ?? [],
      ...model,
    }

    while (layout.panels.some((other) => other.x === p.x && other.y === p.y)) {
      p.x += 30
      p.y += 30
    }
    commit({ ...layout, panels: [...layout.panels, p] })
    select(p.id)
  }
  useEffect(() => {
    usePhysical.setState({
      history: travel,
      add: (id) => {
        if (id) void placeDevice(id)
        else if (local) addPanel()
        else usePhysical.setState({ pick: true })
      },
    })
    return () => {
      usePhysical.setState({ history: undefined, add: undefined })
    }
  })
  useEffect(() => {
    if (!focus) return
    const target = layout.panels.find((p) => p.inventoryId === focus)
    const frame = requestAnimationFrame(() => {
      if (target) {
        setSelected(target.id)
        void flow.fitView({ nodes: [{ id: target.id }], padding: 0.3 })
      }
      usePhysical.setState({ focus: undefined })
    })
    return () => cancelAnimationFrame(frame)
  }, [focus, layout, flow])
  function addPort(kind: Kind) {
    if (!panel) return
    const spot = vacant(panel)
    if (!spot) {
      setMessage('Make the panel larger to fit another socket.')
      return
    }
    const q = { ...spot, id: generateUUID(), kind, label: kind, angle: 0 }
    change({ ...panel, ports: [...panel.ports, q] })
    select(q.id)
  }
  function updateWire(changes: Partial<Wire>) {
    commit({ ...layout, wires: layout.wires.map((w) => (w.id === selected ? { ...w, ...changes } : w)) })
  }
  function describe(end: End) {
    const found = endpoint(layout, end)
    return found ? found.panel.name + ' / ' + found.port.label : '—'
  }
  return (
    <main className="physical">
      {pick && !local && (
        <DeviceInventoryModal open onClose={closePicker} onPick={(d) => void placeDevice(d.id)} />
      )}
      <nav>
        <strong>Physical</strong>
        <select
          aria-label="Cable layer"
          value={filter}
          onChange={(e) => {
            select('')
            setFilter(e.target.value)
          }}
        >
          <option value="All">All cables</option>
          <option value="Data">Data</option>
          <option value="Power">Power</option>
        </select>
        <div className="flex-1" />
        {wire && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            title="Unplug the selected cable (Delete)"
            onClick={deleteSelection}
          >
            <Trash2 size={14} /> Unplug
          </Button>
        )}
        <button title="Undo" disabled={!past.length} onClick={() => travel(true)}>
          <Undo2 size={17} />
        </button>
        <button title="Redo" disabled={!future.length} onClick={() => travel(false)}>
          <Redo2 size={17} />
        </button>
        <button
          aria-pressed={!!layout.patchOnly}
          title="Lock layout while patching"
          onClick={() => {
            commit({ ...layout, patchOnly: !layout.patchOnly })
            select('')
          }}
        >
          {layout.patchOnly ? <Lock size={16} /> : <LockOpen size={16} />}
          {layout.patchOnly ? 'Unlock layout' : 'Lock layout'}
        </button>
        {!local && (
          <button disabled={layout.patchOnly} onClick={() => addPanel()}>
            + Symbol
          </button>
        )}
        {!local && (
          <button disabled={layout.patchOnly} onClick={() => void createDevice()}>
            + New device
          </button>
        )}
        <button className="accent" disabled={layout.patchOnly} onClick={() => usePhysical.getState().add?.()}>
          <Plus size={16} /> {local ? 'Device' : 'From Inventory'}
        </button>
      </nav>
      <div className="board" ref={board}>
        <Canvas edit={edit} />
        <div role="status" className="hint">
          {message ||
            (source
              ? 'From ' + describe(pending) + ' · Select a second port'
              : layout.patchOnly
                ? 'Layout locked · Click two free ports to connect'
                : 'Drag to move · Click two free ports to connect')}
          {(pending || message) && (
            <button title="Cancel" onClick={() => select('')}>
              <X size={15} />
            </button>
          )}
        </div>
      </div>
      <aside>
        <div className="properties" key={selected}>
          {(wire || panel) && (
            <div className="section-title">
              {wire ? 'Cable' : 'Device'}
              <button title="Close" onClick={() => select('')}>
                <X size={16} />
              </button>
            </div>
          )}
          {panel && (
            <>
              <input
                aria-label="Device name"
                disabled={!!panel.inventoryId || fixed || !!part || !!port}
                maxLength={64}
                value={panel.name}
                onChange={(e) => change({ ...panel, name: e.target.value })}
              />
              {panel.inventoryId && (
                <>
                  <button
                    className="tool"
                    onClick={() => panel.inventoryId && openInventory(panel.inventoryId)}
                  >
                    Device details
                  </button>
                  <p className="text-xs text-amber-300">
                    Panel and port edits apply to all canvases using this device. Moving it only affects this
                    canvas.
                  </p>
                </>
              )}
              {port && (
                <>
                  <div className="section-title">
                    {port.kind} · Port label
                    <button
                      disabled={fixed}
                      title="Rotate port"
                      onClick={() =>
                        change({
                          ...panel,
                          ports: panel.ports.map((q) =>
                            q === port ? { ...q, angle: (q.angle + 90) % 360 } : q,
                          ),
                        })
                      }
                    >
                      <RotateCw size={16} />
                    </button>
                  </div>
                  <input
                    disabled={fixed}
                    aria-label="Port label"
                    value={port.label}
                    maxLength={40}
                    onChange={(e) =>
                      change({
                        ...panel,
                        ports: panel.ports.map((q) => (q === port ? { ...q, label: e.target.value } : q)),
                      })
                    }
                  />
                  {current && (
                    <button onClick={() => select(current.id)}>
                      <Cable size={16} /> {current.label} · Edit cable
                    </button>
                  )}
                </>
              )}
              <Inspector p={panel} d={part} q={port} edit={edit}>
                {!part && (
                  <>
                    <div className="section-title">Add port</div>
                    <div className="palette">
                      {kinds.map((k) => (
                        <button
                          disabled={layout.patchOnly || panel.locked}
                          key={k}
                          onClick={() => addPort(k)}
                        >
                          <Connector kind={k} />
                          {k}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </Inspector>
            </>
          )}
          {wire && (
            <>
              <p>
                {describe(wire.from)}
                <br />↔ {describe(wire.to)}
              </p>
              <label>
                Label
                <input
                  value={wire.label}
                  maxLength={30}
                  onChange={(e) => updateWire({ label: e.target.value })}
                />
              </label>
              <label>
                Description
                <textarea value={wire.note} rows={3} onChange={(e) => updateWire({ note: e.target.value })} />
              </label>
              <label>
                Layer
                <select
                  value={wire.power ? 'Power' : 'Data'}
                  onChange={(e) => {
                    setFilter('All')
                    updateWire({ power: e.target.value === 'Power' })
                  }}
                >
                  <option>Data</option>
                  <option>Power</option>
                </select>
              </label>
              <label>
                Route via Y · blank for auto
                <input
                  type="number"
                  placeholder="Auto"
                  value={wire.viaY ?? ''}
                  onChange={(e) =>
                    updateWire({ viaY: e.target.value === '' ? undefined : e.target.valueAsNumber })
                  }
                />
              </label>
              <div className="swatches">
                {colors.map((color) => (
                  <button
                    key={color}
                    title={color}
                    style={{ background: color }}
                    aria-pressed={wire.color === color}
                    onClick={() => updateWire({ color })}
                  />
                ))}
              </div>
            </>
          )}
          <div className="section-title">Devices · {layout.panels.length}</div>
          {layout.panels.map((p) => (
            <button className="line" key={p.id} onClick={() => select(p.id)}>
              {p.name}
              <small>{p.ports.length} ports</small>
            </button>
          ))}
          <div className="section-title">Cables · {layout.wires.length}</div>
          {layout.wires.map((w) => (
            <button className="run" key={w.id} onClick={() => select(w.id)}>
              <b style={{ color: w.color }}>{w.label || 'Cable'}</b>
              <span>
                {describe(w.from)}
                <br />
                {describe(w.to)}
              </span>
            </button>
          ))}
          {!selected && (
            <p>
              Click a device to add ports. Drag its lower corner to resize. Select a cable to label or
              disconnect it. Changes stay in this browser.
            </p>
          )}
        </div>
        {selected && (
          <footer>
            <Button
              size="sm"
              variant={wire ? 'ghost' : 'destructive'}
              className="remove w-full"
              disabled={fixed}
              onClick={deleteSelection}
              title="Delete / Backspace"
            >
              <Trash2 size={14} />
              {wire ? 'Unplug cable' : part ? 'Delete element' : port ? 'Delete port' : 'Delete device'}
            </Button>
          </footer>
        )}
      </aside>
    </main>
  )
}

export default function Physical(props: Props) {
  const active = useDesignStore((s) => s.activeDesignId)
  const id = usePhysical((s) => s.id)
  if (!id || active !== id) return null
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  )
}
