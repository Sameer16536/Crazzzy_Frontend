'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Plus, Loader2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'

export function AdminAddonsTab({
  addons,
  categories,
  products,
  colors,
  sizes,
  printZones,
  onRefresh,
}: {
  addons: any[]
  categories: any[]
  products: any[]
  colors: any[]
  sizes: any[]
  printZones: any[]
  onRefresh: () => Promise<void>
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [addonType, setAddonType] = useState('SLEEVE_PRINT')
  const [price, setPrice] = useState('70')
  const [placementKey, setPlacementKey] = useState('left_sleeve')
  const [compatCatIds, setCompatCatIds] = useState<number[]>([])
  const [compatColorIds, setCompatColorIds] = useState<number[]>([])
  const [artwork, setArtwork] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const uniquePlacements = Array.from(new Set(printZones.map((z) => z.placementKey)))

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault()
    const fd = new FormData()
    fd.append('name', name.trim())
    fd.append('addonType', addonType.trim().toUpperCase())
    fd.append('price', price)
    fd.append('defaultPlacementKey', placementKey)
    if (artwork) fd.append('artwork', artwork)
    if (compatCatIds.length || compatColorIds.length) {
      fd.append(
        'rules',
        JSON.stringify([
          {
            compatibleCategoryIds: compatCatIds,
            compatibleColorIds: compatColorIds,
            compatibleProductIds: [],
            compatibleSizeIds: [],
            compatibleDesignIds: [],
            compatiblePlacements: [placementKey],
            priority: 10,
          },
        ])
      )
    }

    setSaving(true)
    try {
      await api.upload('/admin/builder/addons', fd)
      toast.success('Add-on created')
      setName('')
      setArtwork(null)
      if (fileRef.current) fileRef.current.value = ''
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create add-on')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreateAddon} className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-widest">
          Create Add-on (Sleeve, Logo, Back-Neck, Hem, Future Types)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            placeholder="Add-on Name (e.g. Katana Sleeve Print)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            required
            placeholder="Type (SLEEVE_PRINT, LOGO, BACK_NECK, HEM)"
            value={addonType}
            onChange={(e) => setAddonType(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono"
          />
          <input
            required
            type="number"
            placeholder="Price (₹)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <select
            value={placementKey}
            onChange={(e) => setPlacementKey(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          >
            {(uniquePlacements.length ? uniquePlacements : ['left_sleeve', 'right_sleeve', 'left_chest', 'back_neck']).map(
              (pk) => (
                <option key={pk} value={pk}>
                  {pk}
                </option>
              )
            )}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">
              Restrict to Categories (empty = all)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const active = compatCatIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setCompatCatIds((prev) =>
                        active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {c.name}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">
              Restrict to Colors (empty = all)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {colors.map((c) => {
                const active = compatColorIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setCompatColorIds((prev) =>
                        active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {c.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setArtwork(e.target.files?.[0] || null)}
            className="text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1.5"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create Add-on
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {addons.map((a) => (
          <div key={a.id} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className="relative w-14 h-14 rounded-lg bg-muted/40 border border-border shrink-0 overflow-hidden">
              {a.previewUrl && (
                <Image src={resolveImageUrl(a.previewUrl)} alt={a.name} fill className="object-contain p-1" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{a.name}</p>
              <p className="text-[10px] font-mono text-muted-foreground">
                {a.addonType} · {a.defaultPlacementKey}
              </p>
              <p className="text-xs font-mono font-bold text-primary">₹{a.price}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const fd = new FormData()
                fd.append('isActive', String(!a.isActive))
                await api.uploadPut(`/admin/builder/addons/${a.id}`, fd)
                onRefresh()
              }}
              className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                a.isActive ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground'
              }`}
            >
              {a.isActive ? 'Active' : 'Off'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
