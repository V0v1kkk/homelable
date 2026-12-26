import { describe, expect, it } from 'vitest'
import {
  example,
  groupPorts,
  locked,
  newPart,
  patch,
  place,
  remove,
  updatePart,
  endpoint,
  type Panel,
} from '../model'

function mounted() {
  const layout = example()
  const p = layout.panels[0]
  const plate = { ...newPart(p, 'Panel'), x: 220, y: 45, width: 90, height: 182 }
  const unit: Panel = { ...p, parts: [plate] }
  const group = groupPorts(unit, plate, true)
  layout.panels[0] = group
  return { layout, plate, group }
}
describe('rear panel editor', () => {
  it('moves sockets with their mount without changing cable identities', () => {
    const { layout, plate, group } = mounted()
    const end = layout.wires[0].from
    const before = endpoint(layout, end)!
    layout.panels[0] = updatePart(group, plate.id, { x: 200 })
    expect(endpoint(layout, end)?.x).toBe(before.x - 20)
    expect(group.ports[0].x).toBe(260)
    expect(groupPorts(group, plate, false).ports.every((q) => !q.group)).toBe(true)
  })
  it('keeps ports and cables when removing the panel', () => {
    const { layout, plate } = mounted()
    const next = remove(layout, plate.id)
    expect(next.panels[0].parts).toEqual([])
    expect(next.panels[0].ports).toHaveLength(2)
    expect(next.panels[0].ports[1].group).toBeUndefined()
    expect(next.wires).toEqual(layout.wires)
  })
  it('keeps members inside the mount and rejects a collision with another socket', () => {
    const { group, plate } = mounted()
    expect(place(group, { x: 50, y: 80 }, group.ports[0].id)).toBeUndefined()
    expect(updatePart(group, plate.id, { height: 80 })).toBe(group)
    const full = {
      ...group,
      ports: [...group.ports, { ...group.ports[0], x: 60, id: 'extra', group: undefined }],
    }
    expect(updatePart(full, plate.id, { x: 20 })).toBe(full)
  })
  it('moves grouped decorations and keeps them within their parent', () => {
    const { group, plate } = mounted()
    const led = { ...newPart(group, 'LED'), group: plate.id, x: 225, y: 50 }
    const p = { ...group, parts: [plate, led] }
    expect(updatePart(p, plate.id, { x: 200 }).parts?.[1].x).toBe(205)
    expect(updatePart(p, led.id, { x: 30 })).toBe(p)
  })
  it('protects layout and individual parts while allowing cable operations', () => {
    const { layout, group, plate } = mounted()
    const fixed = { ...group, parts: [{ ...plate, locked: true }] }
    expect(locked(fixed, fixed.ports[0])).toBe(true)
    expect(updatePart(fixed, plate.id, { x: 200 })).toBe(fixed)
    layout.panels[0] = fixed
    expect(remove(layout, group.ports[0].id)).toBe(layout)
    layout.patchOnly = true
    expect(remove(layout, group.id)).toBe(layout)
    const wire = layout.wires[0]
    const free = remove(layout, wire.id)
    expect(free.wires).toHaveLength(0)
    expect(patch(free, wire.from, wire.to).wires).toHaveLength(1)
  })
})
