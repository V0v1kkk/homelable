import { useRef, type PointerEvent } from 'react'
import { useReactFlow } from '@xyflow/react'
import { Lock, LockOpen, Plus } from 'lucide-react'
import type { Actions } from './Canvas'
import {
  fits,
  groupPorts,
  inside,
  locked,
  newPart,
  owner,
  partTypes,
  updatePart,
  type Appearance,
  type Panel,
  type Part,
  type Socket,
} from './model'

function Face({ d }: { d: Part }) {
  const { type, fill, frame, radius, width, height } = d
  const round = ['Round grille', 'Fan', 'Screw', 'LED', 'Circle'].includes(type)
  const grille = type === 'Round grille' || type === 'Vent'
  if (type === 'Text')
    return (
      <span
        style={{ color: fill, fontSize: Math.min(height * 0.76, width / Math.max(1, d.name.length * 0.62)) }}
      >
        {d.name}
      </span>
    )
  return (
    <span
      className="part-face"
      style={{
        backgroundColor: fill,
        borderColor: frame,
        borderRadius: round ? '50%' : radius,
        ...(grille
          ? {
              backgroundImage: 'radial-gradient(circle, ' + fill + ' 54%, ' + frame + ' 56%)',
              backgroundSize: '13px 13px',
            }
          : {}),
        ...(type === 'LED' ? { boxShadow: '0 0 10px ' + fill, inset: 2 } : {}),
      }}
    >
      {type === 'Fan' && (
        <svg viewBox="0 0 100 100" width="100%" height="100%" fill={frame}>
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + (i * 360) / 7 + ' 50 50)'}
              d="M47 46 Q13 20 48 5 Q62 4 63 12 Q43 24 56 41Z"
            />
          ))}
          <circle cx="50" cy="50" r="13" stroke={fill} strokeWidth="3" />
        </svg>
      )}
      {type === 'Screw' && <i />}
    </span>
  )
}

export function PartView({ panel, d, edit }: { panel: Panel; d: Part; edit: Actions }) {
  const flow = useReactFlow()
  const drag = useRef<{ x: number; y: number; before: Panel; resize: boolean; active: boolean } | null>(null)
  const selected = d.id === edit.selected
  const fixed = locked(panel, d) || edit.layout.patchOnly
  function down(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || fixed) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      before: panel,
      resize: (e.target as HTMLElement).classList.contains('part-handle'),
      active: false,
    }
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || fixed || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const dx = Math.round((e.clientX - start.x) / flow.getZoom()),
      dy = Math.round((e.clientY - start.y) / flow.getZoom())
    if (!start.active) {
      if (Math.hypot(dx, dy) < 4) return
      start.active = true
      edit.begin()
      edit.select(d.id)
    }
    const prev = start.before.parts!.find((t) => t.id === d.id)!
    const next = updatePart(
      start.before,
      d.id,
      start.resize
        ? {
            width: Math.max(10, Math.min(panel.width - prev.x, prev.width + dx)),
            height: Math.max(10, Math.min(panel.height - prev.y, prev.height + dy)),
          }
        : {
            x: Math.max(0, Math.min(panel.width - prev.width, prev.x + dx)),
            y: Math.max(44, Math.min(panel.height - prev.height, prev.y + dy)),
          },
    )
    if (next !== start.before || (!dx && !dy)) edit.change(next, true)
  }
  function end() {
    if (drag.current?.active) edit.finish()
    drag.current = null
  }
  return (
    <button
      className={'nodrag nopan part' + (selected ? ' chosen' : '')}
      style={{
        left: d.x - 2,
        top: d.y - 2,
        width: d.width,
        height: d.height,
        cursor: fixed ? 'pointer' : 'move',
      }}
      title={d.name}
      aria-label={panel.name + ' / ' + d.name}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(e) => {
        e.stopPropagation()
        edit.select(d.id)
      }}
    >
      <Face d={d} />
      {selected && !fixed && <span className="part-handle" />}
    </button>
  )
}

function NumberBox({ label, value, onSet }: { label: string; value: number; onSet: (n: number) => void }) {
  return (
    <label>
      {label}
      <input
        type="number"
        aria-label={label}
        key={value}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={(e) => {
          const el = e.currentTarget
          const n = el.valueAsNumber
          el.value = String(value)
          if (Number.isFinite(n) && n !== value) onSet(Math.round(n))
        }}
      />
    </label>
  )
}

function Finish({
  item,
  set,
  text = false,
}: {
  item: Appearance
  set: (a: Appearance) => void
  text?: boolean
}) {
  return (
    <div className="finish">
      <label>
        Color
        <input
          type="color"
          aria-label="Color"
          value={item.fill ?? '#344251'}
          onChange={(e) => set({ fill: e.target.value })}
        />
      </label>
      {!text && (
        <>
          <label>
            Border
            <input
              type="color"
              aria-label="Border"
              value={item.frame ?? '#485665'}
              onChange={(e) => set({ frame: e.target.value })}
            />
          </label>
          <NumberBox
            label="Radius"
            value={item.radius ?? 14}
            onSet={(n) => set({ radius: Math.max(0, Math.min(n, 100)) })}
          />
        </>
      )}
    </div>
  )
}

export function Inspector({
  p,
  d,
  q,
  edit,
  children,
}: {
  children?: React.ReactNode
  p: Panel
  d?: Part
  q?: Socket
  edit: Actions
}) {
  const item = d ?? q
  const inherited = !!(item && p.locked) || !!(item && owner(p, item)?.locked)
  const fixed = locked(p, item) || edit.layout.patchOnly
  const parts = p.parts ?? []
  const mounts = parts.filter((t) => t.type === 'Panel')
  function set(changes: Partial<Part>) {
    if (!d) return
    const next = updatePart(p, d.id, changes)
    if (next !== p) edit.change(next)
  }
  function toggle() {
    if (d) edit.change({ ...p, parts: parts.map((t) => (t === d ? { ...d, locked: !d.locked } : t)) })
    else if (q) edit.change({ ...p, ports: p.ports.map((t) => (t === q ? { ...q, locked: !q.locked } : t)) })
    else edit.change({ ...p, locked: !p.locked })
  }
  function add(type: Part['type']) {
    const part = newPart(p, type)
    edit.change({ ...p, parts: [...parts, part] })
    edit.select(part.id)
  }
  const members = p.ports.filter((t) => t.group === d?.id && d)
  return (
    <>
      <div className="section-title">
        {d?.type ?? (q ? 'Port' : 'Appearance')}
        <button disabled={inherited || edit.layout.patchOnly} onClick={toggle}>
          {fixed ? <Lock size={14} /> : <LockOpen size={14} />}
          {edit.layout.patchOnly ? 'Patch mode' : inherited ? 'Parent locked' : fixed ? 'Unlock' : 'Lock'}
        </button>
      </div>
      <fieldset disabled={fixed}>
        {!item && <Finish item={p} set={(a) => edit.change({ ...p, ...a })} />}
        {d && (
          <>
            <input
              aria-label="Element name"
              maxLength={54}
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <div className="geometry">
              {(['x', 'y', 'width', 'height'] as const).map((k) => (
                <NumberBox key={k} label={k} value={d[k]} onSet={(n) => set({ [k]: n })} />
              ))}
            </div>
            <Finish item={d} text={d.type === 'Text'} set={set} />
            {d.type === 'Panel' && (
              <>
                <button className="tool" onClick={() => edit.change(groupPorts(p, d, true))}>
                  Group ports inside
                </button>
                <button
                  className="tool"
                  disabled={!members.length}
                  onClick={() => edit.change(groupPorts(p, d, false))}
                >
                  Ungroup ports ({members.length})
                </button>
                {members.map((t) => (
                  <button key={t.id} onClick={() => edit.select(t.id)}>
                    {t.label}
                  </button>
                ))}
              </>
            )}
          </>
        )}
        {item && d?.type !== 'Panel' && (
          <label>
            Mounting panel
            <select
              value={item.group ?? ''}
              onChange={(e) => {
                const group = e.target.value || undefined
                if (d) set({ group })
                else edit.change({ ...p, ports: p.ports.map((t) => (t === q ? { ...t, group } : t)) })
              }}
            >
              <option value="">None</option>
              {mounts.map((t) => (
                <option key={t.id} value={t.id} disabled={t.locked || (d ? !fits(t, d) : !inside(t, item))}>
                  {t.name}
                </option>
              ))}
            </select>
            <small>Move inside a panel to join it.</small>
          </label>
        )}
      </fieldset>
      {!item && (
        <>
          <div className="section-title">Panels</div>
          <button className="tool" disabled={fixed} onClick={() => add('Panel')}>
            <Plus size={14} /> Mounting panel
          </button>
          <div className="section-title">Decorations</div>
          <div className="part-tools">
            {partTypes.slice(1).map((type) => (
              <button key={type} disabled={fixed} onClick={() => add(type)}>
                {type}
              </button>
            ))}
          </div>
        </>
      )}
      {item && (
        <button className="tool" onClick={() => edit.select(p.id)}>
          Back to device
        </button>
      )}
      {children}
      {parts.length > 0 && (
        <>
          <div className="section-title">Layers · {parts.length}</div>
          {parts.map((t) => (
            <button className="line" key={t.id} aria-pressed={t === d} onClick={() => edit.select(t.id)}>
              {t.name}
              {locked(p, t) && <Lock size={13} />}
            </button>
          ))}
        </>
      )}
    </>
  )
}
