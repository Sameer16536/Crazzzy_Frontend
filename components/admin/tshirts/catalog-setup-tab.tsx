'use client'

import { useState, useRef, useMemo, useEffect } from 'react'
import Image from 'next/image'
import { Plus, Upload, Save, Loader2, Trash2, Check, ChevronDown } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function AdminCatalogSetupTab({
  products,
  colors,
  sizes,
  onRefresh,
}: {
  products: any[]
  colors: any[]
  sizes: any[]
  onRefresh: () => Promise<void>
}) {
  const [selectedProdId, setSelectedProdId] = useState<number>(products[0]?.id || 0)
  const [createOpen, setCreateOpen] = useState(false)
  const [newProd, setNewProd] = useState({ title: '', price: '899', description: '' })
  const [creating, setCreating] = useState(false)

  const [mockupColorId, setMockupColorId] = useState<number>(colors[0]?.id || 0)
  const [mockupSide, setMockupSide] = useState<'FRONT' | 'BACK'>('FRONT')
  const [uploadingMockup, setUploadingMockup] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [stockEdits, setStockEdits] = useState<Record<string, number>>({})
  const [savingVariants, setSavingVariants] = useState(false)
  const [bulkStock, setBulkStock] = useState('40')

  const [manageColorsSizesOpen, setManageColorsSizesOpen] = useState(false)
  const [newColor, setNewColor] = useState({ name: '', hexCode: '#000000' })
  const [newSize, setNewSize] = useState({ name: '', code: '', chestInches: '42', lengthInches: '27' })

  const activeProd = products.find((p) => p.id === selectedProdId) || products[0]
  const [basePriceInput, setBasePriceInput] = useState(String(activeProd?.price ?? 899))
  const [savingBasePrice, setSavingBasePrice] = useState(false)

  useEffect(() => {
    if (activeProd?.price !== undefined) {
      setBasePriceInput(String(activeProd.price))
    }
  }, [activeProd?.id, activeProd?.price])

  const handleSaveBasePrice = async () => {
    if (!activeProd) return
    const parsed = Number(basePriceInput)
    if (!Number.isFinite(parsed) || parsed < 1) {
      toast.error('Enter a valid base price')
      return
    }
    setSavingBasePrice(true)
    try {
      await api.put(`/admin/builder/products/${activeProd.id}`, { price: parsed })
      toast.success(`Updated ${activeProd.title} base price to ₹${parsed}`)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update price')
    } finally {
      setSavingBasePrice(false)
    }
  }

  const enabledColorIds = useMemo(() => {
    if (!activeProd) return new Set<number>()
    return new Set<number>(
      (activeProd.builderVariants || [])
        .filter((v: any) => v.isActive)
        .map((v: any) => v.colorId)
    )
  }, [activeProd])

  const enabledSizeIds = useMemo(() => {
    if (!activeProd) return new Set<number>()
    return new Set<number>(
      (activeProd.builderVariants || [])
        .filter((v: any) => v.isActive)
        .map((v: any) => v.sizeId)
    )
  }, [activeProd])

  const handleToggleProductColor = async (colorId: number) => {
    if (!activeProd) return
    const currentlyOn = enabledColorIds.has(colorId)
    const targetSizes = enabledSizeIds.size > 0 ? Array.from(enabledSizeIds) : sizes.slice(0, 5).map((s) => s.id)
    const payload = targetSizes.map((sizeId) => {
      const existing = (activeProd.builderVariants || []).find(
        (v: any) => v.colorId === colorId && v.sizeId === sizeId
      )
      return {
        colorId,
        sizeId,
        sku: existing?.sku ?? `CRZ-${activeProd.id}-${colorId}-${sizeId}`,
        stock: existing?.stock ?? 40,
        additionalPrice: Number(existing?.additionalPrice ?? 0),
        isActive: !currentlyOn,
      }
    })
    setSavingVariants(true)
    try {
      await api.put(`/admin/builder/products/${activeProd.id}/variants`, { variants: payload })
      toast.success(currentlyOn ? 'Color disabled for this T-shirt' : 'Color enabled for this T-shirt')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update color')
    } finally {
      setSavingVariants(false)
    }
  }

  const handleToggleProductSize = async (sizeId: number) => {
    if (!activeProd) return
    const currentlyOn = enabledSizeIds.has(sizeId)
    const targetColors = enabledColorIds.size > 0 ? Array.from(enabledColorIds) : colors.slice(0, 5).map((c) => c.id)
    const payload = targetColors.map((colorId) => {
      const existing = (activeProd.builderVariants || []).find(
        (v: any) => v.colorId === colorId && v.sizeId === sizeId
      )
      return {
        colorId,
        sizeId,
        sku: existing?.sku ?? `CRZ-${activeProd.id}-${colorId}-${sizeId}`,
        stock: existing?.stock ?? 40,
        additionalPrice: Number(existing?.additionalPrice ?? 0),
        isActive: !currentlyOn,
      }
    })
    setSavingVariants(true)
    try {
      await api.put(`/admin/builder/products/${activeProd.id}/variants`, { variants: payload })
      toast.success(currentlyOn ? 'Size removed for this T-shirt' : 'Size enabled for this T-shirt')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update size')
    } finally {
      setSavingVariants(false)
    }
  }

  const activeVariants = useMemo(() => {
    if (!activeProd) return []
    return (activeProd.builderVariants || []).filter((v: any) => v.isActive)
  }, [activeProd])

  const handleSaveStock = async () => {
    if (!activeProd || activeVariants.length === 0) return
    const payload = activeVariants.map((v: any) => {
      const key = `${v.colorId}_${v.sizeId}`
      return {
        colorId: v.colorId,
        sizeId: v.sizeId,
        sku: v.sku,
        stock: stockEdits[key] ?? v.stock,
        additionalPrice: Number(v.additionalPrice ?? 0),
        isActive: true,
      }
    })
    setSavingVariants(true)
    try {
      await api.put(`/admin/builder/products/${activeProd.id}/variants`, { variants: payload })
      toast.success('Stock updated!')
      setStockEdits({})
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to save stock')
    } finally {
      setSavingVariants(false)
    }
  }

  const handleUploadMockup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeProd || !mockupColorId) return
    const fd = new FormData()
    fd.append('image', file)
    fd.append('colorId', String(mockupColorId))
    fd.append('side', mockupSide)
    setUploadingMockup(true)
    try {
      await api.upload(`/admin/builder/products/${activeProd.id}/mockups`, fd)
      toast.success(`${mockupSide} mockup updated`)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Mockup upload failed')
    } finally {
      setUploadingMockup(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProd.title.trim()) return
    setCreating(true)
    try {
      const res = await api.post<any>('/admin/builder/products', {
        title: newProd.title,
        price: Number(newProd.price),
        description: newProd.description,
      })
      toast.success('T-shirt fit created')
      setNewProd({ title: '', price: '899', description: '' })
      setCreateOpen(false)
      await onRefresh()
      if (res.data?.id) setSelectedProdId(res.data.id)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create fit')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6 font-[var(--font-body)]">
      {/* Fit Selector Header */}
      <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProdId(p.id)}
              className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all ${
                activeProd?.id === p.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              {p.title} · ₹{Number(p.price)}
            </button>
          ))}
        </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-3.5 py-2 rounded-lg border border-border bg-background hover:border-primary text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus size={14} /> New T-Shirt Fit
          </button>
        </div>

      {activeProd && (
        <div className="bg-card border border-border rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {activeProd.title} — 1-Side Base Price (₹)
            </h3>
            <p className="text-xs text-muted-foreground">
              Applies to 1-side print. Adding a 2nd side automatically adds the configured 2-side fee.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={basePriceInput}
              onChange={(e) => setBasePriceInput(e.target.value)}
              className="w-28 px-3 py-2 rounded-lg bg-background border border-border text-xs font-mono font-bold"
            />
            <button
              type="button"
              disabled={savingBasePrice}
              onClick={handleSaveBasePrice}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
            >
              {savingBasePrice ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Update Price
            </button>
          </div>
        </div>
      )}

      {activeProd && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Enabled Colors & Sizes Toggle Cards */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Available Colors</h3>
                <p className="text-xs text-muted-foreground">
                  Click any color to turn it ON or OFF for {activeProd.title}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {colors
                  .filter((c) => c.isActive)
                  .map((c) => {
                    const active = enabledColorIds.has(c.id)
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={savingVariants}
                        onClick={() => handleToggleProductColor(c.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-all ${
                          active
                            ? 'border-primary bg-primary/10 text-foreground'
                            : 'border-border bg-background text-muted-foreground opacity-60 hover:opacity-100'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-border"
                          style={{ backgroundColor: c.hexCode }}
                        />
                        {c.name}
                        {active && <Check size={12} className="text-primary" />}
                      </button>
                    )
                  })}
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">Available Sizes</h3>
                <p className="text-xs text-muted-foreground">
                  Click sizes to turn them ON or OFF for {activeProd.title}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizes
                  .filter((s) => s.isActive)
                  .map((s) => {
                    const active = enabledSizeIds.has(s.id)
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={savingVariants}
                        onClick={() => handleToggleProductSize(s.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {s.name}
                        {s.measurements?.age && (
                          <span className="text-[10px] opacity-75">({s.measurements.age})</span>
                        )}
                      </button>
                    )
                  })}
              </div>
            </div>

            {/* Active Combinations Stock Editor */}
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  Stock Levels ({activeVariants.length} variants)
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={bulkStock}
                    onChange={(e) => setBulkStock(e.target.value)}
                    className="w-16 px-2 py-1 rounded border border-border bg-background text-xs font-mono"
                    title="Bulk stock value"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, number> = {}
                      activeVariants.forEach((v: any) => {
                        next[`${v.colorId}_${v.sizeId}`] = Number(bulkStock) || 0
                      })
                      setStockEdits(next)
                    }}
                    className="px-2.5 py-1 rounded border border-border text-xs font-semibold hover:border-primary"
                  >
                    Fill All
                  </button>
                  <button
                    type="button"
                    disabled={savingVariants}
                    onClick={handleSaveStock}
                    className="px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1"
                  >
                    {savingVariants ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    Save Stock
                  </button>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-border/50 text-xs">
                {activeVariants.map((v: any) => {
                  const key = `${v.colorId}_${v.sizeId}`
                  const val = stockEdits[key] ?? v.stock
                  return (
                    <div key={key} className="py-2 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full border border-border"
                          style={{ backgroundColor: v.color?.hexCode || '#000' }}
                        />
                        <span className="font-semibold">{v.color?.name}</span>
                        <span className="text-muted-foreground">·</span>
                        <span className="font-bold">{v.size?.name}</span>
                      </div>
                      <input
                        type="number"
                        value={val}
                        onChange={(e) =>
                          setStockEdits((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                        }
                        className="w-20 px-2.5 py-1 rounded border border-border bg-background font-mono text-right"
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Right: Mockup Gallery */}
          <div className="lg:col-span-6 bg-card border border-border rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-foreground">Mockup Photos ({activeProd.title})</h3>
              <p className="text-xs text-muted-foreground">
                Upload or replace Front &amp; Back blank T-shirt images per color.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={mockupColorId}
                onChange={(e) => setMockupColorId(Number(e.target.value))}
                className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
              >
                {colors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={mockupSide}
                onChange={(e) => setMockupSide(e.target.value as 'FRONT' | 'BACK')}
                className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
              >
                <option value="FRONT">FRONT</option>
                <option value="BACK">BACK</option>
              </select>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleUploadMockup} className="hidden" />
              <button
                type="button"
                disabled={uploadingMockup}
                onClick={() => fileRef.current?.click()}
                className="px-3.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
              >
                {uploadingMockup ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                Upload Mockup
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {(activeProd.builderMockups || []).map((m: any) => (
                <div key={m.id} className="border border-border rounded-lg p-2 bg-background space-y-1.5">
                  <div className="relative aspect-[3/4] bg-[#F4F3F0] rounded overflow-hidden">
                    <Image src={resolveImageUrl(m.imageUrl)} alt={m.side} fill className="object-contain" />
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold truncate">
                      {m.color?.name} · {m.side}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`/admin/builder/mockups/${m.id}`)
                        toast.success('Mockup deleted')
                        onRefresh()
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Master Color & Size Creator */}
      <div className="bg-card border border-border rounded-xl">
        <button
          type="button"
          onClick={() => setManageColorsSizesOpen((o) => !o)}
          className="w-full px-5 py-4 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-foreground hover:bg-muted/20"
        >
          <span>Add New Global Color Swatch or Size</span>
          <ChevronDown size={16} className={`transition-transform ${manageColorsSizesOpen ? 'rotate-180' : ''}`} />
        </button>

        {manageColorsSizesOpen && (
          <div className="p-5 pt-2 border-t border-border/50 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newColor.name.trim()) return
                await api.post('/admin/builder/colors', { ...newColor, displayOrder: colors.length + 1 })
                toast.success('Color added')
                setNewColor({ name: '', hexCode: '#000000' })
                onRefresh()
              }}
              className="space-y-3"
            >
              <p className="font-bold">Add New Color</p>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Color name (e.g. Sage Green)"
                  value={newColor.name}
                  onChange={(e) => setNewColor({ ...newColor, name: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-background border border-border"
                />
                <input
                  type="color"
                  value={newColor.hexCode}
                  onChange={(e) => setNewColor({ ...newColor, hexCode: e.target.value })}
                  className="w-11 h-9 rounded border border-border cursor-pointer"
                />
                <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-bold">
                  Add
                </button>
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newSize.name.trim() || !newSize.code.trim()) return
                await api.post('/admin/builder/sizes', {
                  name: newSize.name.trim(),
                  code: newSize.code.trim().toUpperCase(),
                  displayOrder: sizes.length + 1,
                  measurements: {
                    chestInches: Number(newSize.chestInches),
                    lengthInches: Number(newSize.lengthInches),
                  },
                })
                toast.success('Size added')
                setNewSize({ name: '', code: '', chestInches: '42', lengthInches: '27' })
                onRefresh()
              }}
              className="space-y-3"
            >
              <p className="font-bold">Add New Size</p>
              <div className="grid grid-cols-4 gap-2">
                <input
                  required
                  placeholder="Label (3XL)"
                  value={newSize.name}
                  onChange={(e) => setNewSize({ ...newSize, name: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-background border border-border"
                />
                <input
                  required
                  placeholder="Code (XXXL)"
                  value={newSize.code}
                  onChange={(e) => setNewSize({ ...newSize, code: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-background border border-border font-mono"
                />
                <input
                  placeholder="Chest"
                  value={newSize.chestInches}
                  onChange={(e) => setNewSize({ ...newSize, chestInches: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-background border border-border"
                />
                <button type="submit" className="px-3 py-2 rounded-lg bg-primary text-primary-foreground font-bold">
                  Add
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Create New Fit Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md font-[var(--font-body)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase font-sans">
              Add New T-Shirt Fit
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Product Title *</span>
              <input
                required
                placeholder="e.g. Heavyweight Hoodie Tee"
                value={newProd.title}
                onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Base 1-Side Price (₹) *</span>
              <input
                required
                type="number"
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Description</span>
              <textarea
                rows={2}
                value={newProd.description}
                onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-bold uppercase inline-flex items-center justify-center gap-2"
            >
              {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Create Product
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
