'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'

export function AdminColorsSizesTab({
  colors,
  sizes,
  onRefresh,
}: {
  colors: any[]
  sizes: any[]
  onRefresh: () => Promise<void>
}) {
  const [newColor, setNewColor] = useState({ name: '', hexCode: '#000000', displayOrder: '0' })
  const [newSize, setNewSize] = useState({
    name: '',
    code: '',
    chestInches: '40',
    lengthInches: '28',
    shoulderInches: '18',
    maxPrintW: '11',
    maxPrintH: '14',
    displayOrder: '0',
  })

  const handleAddColor = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/builder/colors', {
        name: newColor.name,
        hexCode: newColor.hexCode,
        displayOrder: Number(newColor.displayOrder),
      })
      toast.success('Color added')
      setNewColor({ name: '', hexCode: '#000000', displayOrder: '0' })
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to add color')
    }
  }

  const handleAddSize = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/admin/builder/sizes', {
        name: newSize.name,
        code: newSize.code,
        displayOrder: Number(newSize.displayOrder),
        measurements: {
          chestInches: Number(newSize.chestInches),
          lengthInches: Number(newSize.lengthInches),
          shoulderInches: Number(newSize.shoulderInches),
          maxPrintW: Number(newSize.maxPrintW),
          maxPrintH: Number(newSize.maxPrintH),
        },
      })
      toast.success('Size added')
      setNewSize({
        name: '',
        code: '',
        chestInches: '40',
        lengthInches: '28',
        shoulderInches: '18',
        maxPrintW: '11',
        maxPrintH: '14',
        displayOrder: '0',
      })
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to add size')
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Colors */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-widest">T-Shirt Colors</h2>
        <form onSubmit={handleAddColor} className="flex flex-wrap gap-2">
          <input
            required
            placeholder="Color name (e.g. Crimson Red)"
            value={newColor.name}
            onChange={(e) => setNewColor({ ...newColor, name: e.target.value })}
            className="flex-1 min-w-[140px] px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            type="color"
            value={newColor.hexCode}
            onChange={(e) => setNewColor({ ...newColor, hexCode: e.target.value })}
            className="w-11 h-9 rounded border border-border cursor-pointer"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1"
          >
            <Plus size={14} /> Add
          </button>
        </form>

        <div className="space-y-2">
          {colors.map((c) => (
            <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-background">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full border border-border" style={{ backgroundColor: c.hexCode }} />
                <div>
                  <p className="text-xs font-bold">{c.name}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">{c.hexCode}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/admin/builder/colors/${c.id}`, { isActive: !c.isActive })
                    onRefresh()
                  }}
                  className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                    c.isActive ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Inactive'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.delete(`/admin/builder/colors/${c.id}`)
                    onRefresh()
                  }}
                  className="p-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sizes */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-widest">T-Shirt Sizes & Chart</h2>
        <form onSubmit={handleAddSize} className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <input
            required
            placeholder="Name (e.g. Adult 2XL)"
            value={newSize.name}
            onChange={(e) => setNewSize({ ...newSize, name: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            required
            placeholder="Code (ADULT_2XL)"
            value={newSize.code}
            onChange={(e) => setNewSize({ ...newSize, code: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono"
          />
          <input
            type="number"
            placeholder="Max Print W (in)"
            value={newSize.maxPrintW}
            onChange={(e) => setNewSize({ ...newSize, maxPrintW: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            type="number"
            placeholder="Max Print H (in)"
            value={newSize.maxPrintH}
            onChange={(e) => setNewSize({ ...newSize, maxPrintH: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            type="number"
            placeholder="Chest (in)"
            value={newSize.chestInches}
            onChange={(e) => setNewSize({ ...newSize, chestInches: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center justify-center gap-1"
          >
            <Plus size={14} /> Add Size
          </button>
        </form>

        <div className="space-y-2">
          {sizes.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-background">
              <div>
                <p className="text-xs font-bold">
                  {s.name} <span className="font-mono text-muted-foreground">({s.code})</span>
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Chest {s.measurements?.chestInches ?? '—'}&quot; · Print Max {s.measurements?.maxPrintW ?? '—'}×{s.measurements?.maxPrintH ?? '—'}&quot;
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.put(`/admin/builder/sizes/${s.id}`, { isActive: !s.isActive })
                  onRefresh()
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                  s.isActive ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground'
                }`}
              >
                {s.isActive ? 'Active' : 'Inactive'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
