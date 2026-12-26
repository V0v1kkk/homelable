import { create } from 'zustand'
import { toast } from 'sonner'
import { isAxiosError } from 'axios'
import { api } from '@/api/client'
import { useDesignStore } from '@/stores/designStore'
import type { Layout, Panel } from './model'

export const local = import.meta.env.VITE_STANDALONE === 'true'
export const physicalKey = (id: string) => 'homelable_physical:' + id
type Snapshot = Layout & { revision?: string }
type Versions = { revision?: string; models: Record<string, string> }
type State = {
  id: string | null
  layout: Layout
  dirty: boolean
  seq: number
  versions: Versions
  pick: boolean
  focus?: string
  add?: (id?: string) => void
  history?: (back: boolean) => void
  change: (layout: Layout) => void
  load: (id: string) => Promise<boolean>
  save: (id: string) => Promise<boolean>
}

const empty = (): Layout => ({ panels: [], wires: [] })
let queue = Promise.resolve(true)
export const usePhysical = create<State>((set, get) => ({
  id: null,
  layout: empty(),
  dirty: false,
  seq: 0,
  pick: false,
  versions: { models: {} },
  change: (layout) => set((s) => ({ layout, dirty: true, seq: s.seq + 1 })),
  async load(id) {
    const data: Snapshot = local
      ? (JSON.parse(localStorage.getItem(physicalKey(id)) ?? 'null') ?? empty())
      : (await api.get<Snapshot>('/physical/' + id)).data
    if (useDesignStore.getState().activeDesignId !== id) return false
    const models: Record<string, string> = {}
    for (const p of data.panels) if (p.inventoryId && p.revision) models[p.inventoryId] = p.revision
    set({
      id,
      layout: data,
      dirty: false,
      seq: 0,
      pick: false,
      versions: { revision: data.revision, models },
    })
    return true
  },
  save(id) {
    // Serialize autosave and switch, taking the latest edits and revisions at execution.
    queue = queue.then(async () => {
      const s = get()
      if (id !== s.id) return false
      if (!s.dirty) return true
      try {
        let versions = s.versions
        if (local) localStorage.setItem(physicalKey(id), JSON.stringify(s.layout))
        else {
          const panels = s.layout.panels.map((p) =>
            p.inventoryId ? { ...p, revision: versions.models[p.inventoryId] ?? p.revision } : p,
          )
          const res = await api.put<Versions>('/physical/' + id, {
            ...s.layout,
            panels,
            revision: versions.revision,
          })
          versions = { revision: res.data.revision, models: { ...versions.models, ...res.data.models } }
        }
        if (get().id === id) set({ versions, dirty: get().seq !== s.seq })
        return true
      } catch (e) {
        const detail = isAxiosError(e) ? e.response?.data?.detail : null
        toast.error(typeof detail === 'string' ? detail : 'Could not save physical canvas')
        return false
      }
    })
    return queue
  },
}))

export type DevicePanel = Partial<Panel> & {
  name: string
  inventoryId: string
  designs: { id: string; name: string }[]
}
export async function fetchPanel(id: string) {
  return (await api.get<DevicePanel>('/physical/devices/' + encodeURIComponent(id))).data
}
