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
  'Other',
] as const
export type Kind = (typeof kinds)[number]
export type Point = { x: number; y: number }
export type Socket = Point & { id: string; kind: Kind; label: string; angle: number }
export type Panel = Point & { id: string; name: string; width: number; height: number; ports: Socket[] }
export type Wire = Pick<Cable, 'id' | 'from' | 'to' | 'color'> & { label: string; note: string }
export type Layout = { panels: Panel[]; wires: Wire[] }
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
    note: '',
    from,
    to,
    color: colors[layout.wires.length % colors.length],
  }
  return { ...layout, wires: [...layout.wires, wire] }
}

export function remove(layout: Layout, id: string): Layout {
  const panels = layout.panels
    .filter((p) => p.id !== id)
    .map((p) => ({
      ...p,
      ports: p.ports.filter((q) => q.id !== id),
    }))
  const wires = layout.wires.filter(
    (w) => ![w.id, w.from.portId, w.to.portId, w.from.deviceId, w.to.deviceId].includes(id),
  )
  return { panels, wires }
}

export function place(p: Panel, point: Point, ignore?: string) {
  const x = Math.max(40, Math.min(p.width - 40, Math.round(point.x / 5) * 5))
  const y = Math.max(80, Math.min(p.height - 45, Math.round(point.y / 5) * 5))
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
