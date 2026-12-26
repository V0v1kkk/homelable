import { useRef, type PointerEvent } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  ViewportPortal,
  useReactFlow,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Connector } from './Connector'
import { PartView } from './Parts'
import {
  locked,
  endpoint,
  place,
  wireAt,
  type End,
  type Layout,
  type Panel,
  type Point,
  type Socket,
} from './model'

export interface Actions {
  filter: string
  layout: Layout
  selected: string
  pending?: End
  select: (id: string) => void
  connect: (end: End) => void
  change: (p: Panel, transient?: boolean) => void
  begin: () => void
  finish: () => void
}

type CaseNode = Node<{ panel: Panel; edit: Actions }, 'panel'>

function RearPanel({ data }: NodeProps<CaseNode>) {
  const { panel, edit } = data
  const flow = useReactFlow()
  const origin = useRef<Point | null>(null)
  const moved = useRef(false)
  const parts = panel.parts ?? []
  const fixed = edit.layout.patchOnly || panel.locked
  const active =
    parts.some((t) => t.id === edit.selected) ||
    panel.id === edit.selected ||
    panel.ports.some((q) => q.id === edit.selected)

  function start(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    origin.current = { x: e.clientX, y: e.clientY }
    moved.current = false
  }
  function drag(e: PointerEvent<HTMLButtonElement>, port?: Socket) {
    if (fixed || locked(panel, port) || !origin.current || !e.currentTarget.hasPointerCapture(e.pointerId))
      return
    if (!moved.current) {
      if (Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) < 4) return
      moved.current = true
      edit.begin()
      edit.select(port?.id ?? panel.id)
    }
    const pt = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }, { snapToGrid: false })
    const x = pt.x - panel.x,
      y = pt.y - panel.y
    if (port) {
      const spot = place(panel, { x, y }, port.id)
      if (spot)
        edit.change(
          { ...panel, ports: panel.ports.map((q) => (q.id === port.id ? { ...q, ...spot } : q)) },
          true,
        )
    } else {
      edit.change(
        {
          ...panel,
          width: Math.max(
            220,
            ...parts.map((t) => t.x + t.width),
            ...panel.ports.map((q) => q.x + 40),
            Math.round(x / 10) * 10,
          ),
          height: Math.max(
            160,
            ...parts.map((t) => t.y + t.height),
            ...panel.ports.map((q) => q.y + 45),
            Math.round(y / 10) * 10,
          ),
        },
        true,
      )
    }
  }
  function stop() {
    origin.current = null
    if (moved.current) edit.finish()
  }
  return (
    <section
      className={'rear ' + (active ? 'active' : '')}
      style={{
        width: panel.width,
        height: panel.height,
        background: panel.fill,
        borderRadius: panel.radius,
        borderColor: active ? undefined : panel.frame,
      }}
      onClick={() => edit.select(panel.id)}
    >
      <header>
        <span>{panel.name}</span>
        <small>{panel.ports.length} PORTS</small>
      </header>
      {[...parts.filter((t) => t.type === 'Panel'), ...parts.filter((t) => t.type !== 'Panel')].map((d) => (
        <PartView key={d.id} d={d} panel={panel} edit={edit} />
      ))}
      {panel.ports.map((q) => {
        const wire = wireAt(edit.layout, q.id)
        const focus = edit.selected === q.id || edit.pending?.portId === q.id || edit.selected === wire?.id
        return (
          <button
            key={q.id}
            className={'nodrag nopan socket ' + (focus ? 'focus' : '')}
            style={{ left: q.x, top: q.y, borderColor: wire?.color }}
            aria-label={panel.name + ' / ' + q.label}
            title={q.kind + ' · ' + q.label + (wire ? ' · ' + wire.label : '')}
            onPointerDown={start}
            onPointerMove={(e) => drag(e, q)}
            onPointerUp={stop}
            onPointerCancel={stop}
            onClick={(e) => {
              e.stopPropagation()
              if (!moved.current || e.detail === 0) edit.connect({ deviceId: panel.id, portId: q.id })
            }}
          >
            <Connector kind={q.kind} angle={q.angle} />
            <span style={{ maxWidth: q.label.length > 8 ? 150 : 80 }}>{q.label}</span>
          </button>
        )
      })}
      {!fixed && (
        <button
          className="nodrag nopan grip"
          title="Drag to resize"
          aria-label="Resize panel"
          onPointerDown={start}
          onPointerMove={(e) => drag(e)}
          onPointerUp={stop}
          onPointerCancel={stop}
        >
          ◢
        </button>
      )}
    </section>
  )
}

const nodeTypes = { panel: RearPanel }

function Wiring({ layout, selected, select, filter }: Actions) {
  return (
    <ViewportPortal>
      <svg className="wire-layer" width="1" height="1" overflow="visible">
        {layout.wires.map((w) => {
          if (filter !== 'All' && (filter === 'Power') !== !!w.power) return null
          const a = endpoint(layout, w.from),
            b = endpoint(layout, w.to)
          if (!a || !b) return null
          const vertical = Math.abs(b.x - a.x) < Math.abs(b.y - a.y)
          const x = (a.x + b.x) / 2,
            y = (a.y + b.y) / 2
          const bend = vertical && w.viaY === undefined ? 75 : 0
          const path =
            w.viaY !== undefined
              ? ['M', a.x, a.y, 'h', 65, 'V', w.viaY, 'H', b.x - 65, 'V', b.y, 'h', 65].join(' ')
              : vertical
                ? `M${a.x} ${a.y} C${a.x + 100} ${a.y} ${b.x + 100} ${b.y} ${b.x} ${b.y}`
                : `M${a.x} ${a.y} C${x} ${a.y} ${x} ${b.y} ${b.x} ${b.y}`
          const focus = [w.id, a.port.id, b.port.id].includes(selected)
          const width = Math.max(46, w.label.length * 8.6 + 20)
          return (
            <g
              key={w.id}
              className="nopan wire"
              onClick={(e) => {
                e.stopPropagation()
                select(w.id)
              }}
            >
              <path
                d={path}
                pathLength="100"
                strokeDasharray="80 20"
                strokeDashoffset="-10"
                stroke="transparent"
                strokeWidth="16"
                fill="none"
                style={{ pointerEvents: 'stroke' }}
              />
              <path d={path} stroke="#080f18" strokeWidth={focus ? 10 : 7} fill="none" />
              <path d={path} stroke={w.color} strokeWidth={focus ? 6 : 3.5} fill="none" />
              {[a, b].map((end) => (
                <circle key={end.port.id} cx={end.x} cy={end.y} r="5" fill={w.color} />
              ))}
              <g
                transform={'translate(' + (x + bend) + ',' + (w.viaY ?? y) + ')'}
                style={{ pointerEvents: 'all' }}
              >
                <rect
                  x={-width / 2}
                  y="-13"
                  width={width}
                  height="26"
                  rx="6"
                  stroke={w.color}
                  fill="#0f1823"
                />
                <text textAnchor="middle" fill={w.color} y="5">
                  {w.label}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
    </ViewportPortal>
  )
}

export function Canvas({ edit }: { edit: Actions }) {
  const nodes: CaseNode[] = edit.layout.panels.map((panel) => ({
    id: panel.id,
    type: 'panel',
    draggable: !edit.layout.patchOnly && !panel.locked,
    position: { x: panel.x, y: panel.y },
    width: panel.width,
    height: panel.height,
    data: { panel, edit },
  }))
  return (
    <ReactFlow
      nodes={nodes}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.12 }}
      minZoom={0.25}
      maxZoom={2.5}
      snapToGrid
      snapGrid={[10, 10]}
      nodesConnectable={false}
      deleteKeyCode={null}
      onPaneClick={() => edit.select('')}
      onNodeDragStart={(_, n) => {
        edit.begin()
        edit.select(n.id)
      }}
      onNodeDrag={(_, n) => edit.change({ ...n.data.panel, ...n.position }, true)}
      onNodeDragStop={(_, n) => {
        edit.change({ ...n.data.panel, ...n.position }, true)
        edit.finish()
      }}
    >
      <Background gap={20} color="#374658" size={1.3} />
      <Controls showInteractive={false} />
      <Wiring {...edit} />
    </ReactFlow>
  )
}
