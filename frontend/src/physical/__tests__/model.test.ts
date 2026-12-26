import { describe, expect, it } from 'vitest'
import { endpoint, example, patch, place, remove, vacant } from '../model'

describe('physical patching', () => {
  it('rejects missing, identical and busy ends', () => {
    const scene = example()
    const { from, to } = scene.wires[0]
    const free = { ...from, portId: scene.panels[0].ports[0].id }
    expect(patch(scene, free, free)).toBe(scene)
    expect(patch(scene, free, to)).toBe(scene)
    expect(patch(scene, from, free)).toBe(scene)
    expect(patch(scene, free, { ...to, portId: 'missing' })).toBe(scene)
  })

  it('supports adapters and releases the far socket on deletion', () => {
    const scene = example()
    const { from, to, id } = scene.wires[0]
    const free = { ...from, portId: scene.panels[0].ports[0].id }
    const next = patch(remove(scene, id), free, to)
    expect(next.wires).toHaveLength(1)
    expect(remove(next, free.portId).wires).toHaveLength(0)
    expect(remove(next, to.deviceId).wires).toHaveLength(0)
    expect(scene.wires[0].id).toBe(id)
  })

  it('resolves both panel and socket offsets by stable ID', () => {
    const scene = example()
    const panel = scene.panels[0]
    panel.x += 20
    panel.ports[1].y += 5
    panel.ports[1].label = 'Changed'
    expect(endpoint(scene, scene.wires[0].from)).toMatchObject({ x: 280, y: 175 })
  })

  it('avoids collisions and clamps sockets to the panel', () => {
    const panel = example().panels[0]
    expect(place(panel, panel.ports[0])).toBeUndefined()
    expect(place(panel, { x: -7, y: 999 })).toEqual({ x: 40, y: 185 })
    expect(vacant(panel)).toEqual({ x: 45, y: 85 })
  })
})

describe('physical inventory', () => {
  it('classifies a mains lead as power and preserves the catalogue when unplugged', () => {
    const scene = example()
    const [a, b] = scene.panels
    a.ports[0].kind = 'Type E'
    b.ports[0].kind = 'C14'
    scene.records = [{ id: 'one', name: 'Reference', notes: 'Manual' }]
    const [from, to] = [a, b].map((p) => ({ deviceId: p.id, portId: p.ports[0].id }))
    const next = patch(scene, from, to)
    expect(next.wires[0].power).toBe(false)
    expect(next.wires[1].power).toBe(true)
    expect(remove(next, next.wires[1].id).records).toEqual(scene.records)
  })
})
