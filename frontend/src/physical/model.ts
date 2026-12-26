import type { Cable } from '@/types/rack'
import { generateUUID } from '@/utils/uuid'

export const kinds = [
  'RJ45',
  'SFP',
  'SFP+',
  'USB-A',
  'USB-B',
  'USB-C',
  'HDMI',
  'DP',
  'C14',
  'C13',
  'Type E',
  'Coax F',
  'DC',
  'Micro USB',
  'Other',
] as const
export type Kind = (typeof kinds)[number]
export type Point = { x: number; y: number }
export type Socket = Point & { group?: string; locked?: boolean } & {
  id: string
  kind: Kind
  label: string
  angle: number
}
export type Panel = Point &
  Appearance & { parts?: Part[]; locked?: boolean } & {
    id: string
    name: string
    notes?: string
    width: number
    height: number
    ports: Socket[]
  }
export type Wire = Pick<Cable, 'id' | 'from' | 'to' | 'color'> & {
  label: string
  note: string
  power?: boolean
  viaY?: number
}
export type RecordCard = { id: string; name: string; notes: string }
export type Layout = { records?: RecordCard[]; patchOnly?: boolean; panels: Panel[]; wires: Wire[] }
export type End = Wire['from']
export const colors = ['#51b5ff', '#32dfb0', '#ffb452', '#b69bff', '#ff788c', '#eff4ff']

export function position(panel: Panel, port: Point) {
  return { x: panel.x + port.x, y: panel.y + port.y }
}

export function endpoint(layout: Layout, end: End) {
  const panel = layout.panels.find((p) => p.id === end.deviceId)
  const port = panel?.ports.find((p) => p.id === end.portId)
  if (panel && port) return { panel, port, ...position(panel, port) }
}

export function wireAt(layout: Layout, port: string) {
  return layout.wires.find((w) => w.from.portId === port || w.to.portId === port)
}

// Adapters exist, so connector types are descriptive. A socket has one plug.
export function patch(layout: Layout, from: End, to: End): Layout {
  if (
    from.portId === to.portId ||
    !endpoint(layout, from) ||
    !endpoint(layout, to) ||
    wireAt(layout, from.portId) ||
    wireAt(layout, to.portId)
  )
    return layout
  let i = 1
  while (layout.wires.some((w) => w.label === 'C' + i)) i++
  const wire = {
    id: generateUUID(),
    label: 'C' + i,
    power: [from, to].some((end) =>
      ['C13', 'C14', 'Type E', 'DC'].includes(endpoint(layout, end)!.port.kind),
    ),
    note: '',
    from,
    to,
    color: colors[layout.wires.length % colors.length],
  }
  return { ...layout, wires: [...layout.wires, wire] }
}

export function remove(layout: Layout, id: string): Layout {
  if (!layout.wires.some((w) => w.id === id)) {
    if (layout.patchOnly) return layout
    for (const p of layout.panels) {
      const item = p.parts?.find((d) => d.id === id) ?? p.ports.find((q) => q.id === id)
      if ((item || p.id === id) && locked(p, item)) return layout
    }
  }
  const panels = layout.panels
    .filter((p) => p.id !== id)
    .map((p) => ({
      ...p,
      ports: p.ports.filter((q) => q.id !== id).map((q) => (q.group === id ? { ...q, group: undefined } : q)),
      parts: p.parts
        ?.filter((t) => t.id !== id)
        .map((t) => (t.group === id ? { ...t, group: undefined } : t)),
    }))
  const wires = layout.wires.filter(
    (w) => ![w.id, w.from.portId, w.to.portId, w.from.deviceId, w.to.deviceId].includes(id),
  )
  return { ...layout, panels, wires }
}

export function place(p: Panel, point: Point, ignore?: string) {
  const x = Math.max(40, Math.min(p.width - 40, Math.round(point.x / 5) * 5))
  const y = Math.max(80, Math.min(p.height - 45, Math.round(point.y / 5) * 5))
  const socket = p.ports.find((q) => q.id === ignore)
  const mount = socket && owner(p, socket)
  if (locked(p, socket) || (mount && !inside(mount, { x, y }))) return
  if (!p.ports.some((q) => q.id !== ignore && Math.abs(q.x - x) < 70 && Math.abs(q.y - y) < 65))
    return { x, y }
}

export function vacant(p: Panel) {
  for (let y = 85; y <= p.height - 45; y += 70)
    for (let x = 45; x <= p.width - 40; x += 75) {
      const spot = place(p, { x, y })
      if (spot) return spot
    }
}

export function example(): Layout {
  const panels = ['Computer', 'Display'].map((name, i) => ({
    id: generateUUID(),
    name,
    x: i * 520,
    y: 0,
    width: 320,
    height: 230,
    ports: ['USB-C', 'HDMI'].map((label, j): Socket => ({
      id: generateUUID(),
      label,
      kind: j ? 'HDMI' : 'USB-C',
      angle: 0,
      x: i ? 60 : 260,
      y: 85 + j * 85,
    })),
  }))
  const [a, b] = panels.map((p) => ({ deviceId: p.id, portId: p.ports[1].id }))
  return patch({ panels, wires: [] }, a, b)
}

export type Appearance = { fill?: string; frame?: string; radius?: number }
export const partTypes = [
  'Panel',
  'Round grille',
  'Vent',
  'Fan',
  'Screw',
  'LED',
  'Text',
  'Rectangle',
  'Circle',
] as const
export type PartType = (typeof partTypes)[number]
export type Part = Point &
  Appearance & {
    id: string
    type: PartType
    name: string
    width: number
    height: number
    locked?: boolean
    group?: string
  }

export function newPart(panel: Panel, type: PartType): Part {
  const small = type === 'LED' || type === 'Screw'
  const width = small ? 20 : type === 'Panel' ? 180 : 120
  const height = small
    ? 20
    : type === 'Text'
      ? 30
      : ['Circle', 'Fan', 'Round grille'].includes(type)
        ? Math.min(120, panel.height - 44)
        : 100
  const count = (panel.parts ?? []).filter((d) => d.type === type).length
  const offset = (count % 4) * 8
  return {
    id: generateUUID(),
    type,
    name: type + ' ' + (count + 1),
    width,
    height,
    x: Math.min(panel.width - width, Math.round((panel.width - width) / 2) + offset),
    y: Math.min(panel.height - height, Math.round((panel.height - height + 44) / 2) + offset),
    fill: type === 'LED' ? '#43e4ad' : type === 'Text' ? '#94aec4' : small ? '#758699' : '#161f2b',
    frame: '#8294a8',
    radius: 7,
  }
}

export function owner(p: Panel, item: { group?: string }) {
  return p.parts?.find((d) => d.id === item.group && d.type === 'Panel')
}
export function locked(p: Panel, item?: Part | Socket) {
  return !!(p.locked || item?.locked || (item && owner(p, item)?.locked))
}
export function inside(d: Part, pt: Point) {
  return pt.x >= d.x && pt.x <= d.x + d.width && pt.y >= d.y && pt.y <= d.y + d.height
}
export function fits(mount: Part, child: Part) {
  return (
    child.type !== 'Panel' &&
    inside(mount, child) &&
    inside(mount, { x: child.x + child.width, y: child.y + child.height })
  )
}

export function groupPorts(p: Panel, d: Part, join: boolean): Panel {
  if (d.type !== 'Panel' || locked(p, d)) return p
  return {
    ...p,
    ports: p.ports.map((q) => {
      if (locked(p, q)) return q
      if (join && !q.group && inside(d, q)) return { ...q, group: d.id }
      if (!join && q.group === d.id) return { ...q, group: undefined }
      return q
    }),
  }
}

// Positions stay device-relative. Moving a mount translates all members in one history step.
export function updatePart(p: Panel, id: string, patch: Partial<Part>): Panel {
  const d = p.parts?.find((t) => t.id === id)
  if (!d || locked(p, d)) return p
  const next = { ...d, ...patch }
  const dx = next.x - d.x,
    dy = next.y - d.y
  const shift = <T extends Point & { group?: string }>(q: T) =>
    q.group === id ? { ...q, x: q.x + dx, y: q.y + dy } : q
  const parts = (p.parts ?? []).map((t) => (t === d ? next : shift(t)))
  const ports = p.ports.map(shift)
  if (parts.some((t) => t.group === id && !fits(next, t))) return p
  const parent = owner(p, next)
  if (parent && !fits(parent, next)) return p
  if (
    parts.some(
      (t) =>
        t.width < 10 ||
        t.height < 10 ||
        t.x < 0 ||
        t.y < 44 ||
        t.x + t.width > p.width ||
        t.y + t.height > p.height,
    )
  )
    return p
  if (
    ports.some(
      (q) =>
        q.group === id &&
        (!inside(next, q) ||
          q.x < 40 ||
          q.x > p.width - 40 ||
          q.y < 80 ||
          q.y > p.height - 45 ||
          ports.some(
            (other) => other.group !== id && Math.abs(q.x - other.x) < 70 && Math.abs(q.y - other.y) < 65,
          )),
    )
  )
    return p
  return { ...p, parts, ports }
}
