import { useEffect, useState } from 'react'
import { useDesignStore } from '@/stores/designStore'
import { fetchPanel, local, usePhysical, type DevicePanel } from './store'

export function DevicePanels({ id, close }: { id: string; close: () => void }) {
  const [panel, set] = useState<DevicePanel>()
  useEffect(() => {
    if (local) return
    let current = true
    void fetchPanel(id)
      .then((p) => {
        if (current) set(p)
      })
      .catch(() => set(undefined))
    return () => {
      current = false
    }
  }, [id])
  if (!panel?.ports || panel.inventoryId !== id) return null
  return (
    <section className="mt-4 rounded-lg border p-3 text-sm">
      <strong>Physical · {panel.ports.length} ports</strong>
      <div className="flex flex-wrap gap-2 my-2">
        {panel.ports.map((p) => (
          <span className="bg-secondary px-2 rounded" key={p.id}>
            {p.kind} · {p.label}
          </span>
        ))}
      </div>
      {panel.designs.map((d) => (
        <button
          type="button"
          className="text-primary mr-3 hover:underline"
          key={d.id}
          onClick={() => {
            close()
            usePhysical.setState({ focus: id })
            useDesignStore.getState().setActiveDesign(d.id)
          }}
        >
          Edit panel in {d.name} →
        </button>
      ))}
    </section>
  )
}
