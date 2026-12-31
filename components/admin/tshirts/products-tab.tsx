'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Plus, Upload, Save, Loader2, Trash2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'

export function AdminTshirtProductsTab({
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
  const [creating, setCreating] = useState(false)
  const [newProd, setNewProd] = useState({ title: '', price: '399', originalPrice: '699', description: '' })
  const [selectedProdId, setSelectedProdId] = useState<number>(products[0]?.id || 0)
  const [mockupColorId, setMockupColorId] = useState<number>(colors[0]?.id || 0)
  const [mockupSide, setMockupSide] = useState<'FRONT' | 'BACK'>('FRONT')
  const [uploadingMockup, setUploadingMockup] = useState(false)
  const [savingVariants, setSavingVariants] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const activeProd = products.find((p) => p.id === selectedProdId) || products[0]
  const [variantEdits, setVariantEdits] = useState<Record<string, { stock: number; additionalPrice: number; sku: string; isActive: boolean }>>({})

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProd.title.trim()) return
    setCreating(true)
    try {
      const res = await api.post<any>('/admin/builder/products', {
        title: newProd.title,
        price: Number(newProd.price),
        originalPrice: newProd.originalPrice ? Number(newProd.originalPrice) : null,
        description: newProd.description,
      })
      toast.success('Customizable T-shirt product created')
      setNewProd({ title: '', price: '399', originalPrice: '699', description: '' })
      await onRefresh()
      if (res.data?.id) setSelectedProdId(res.data.id)
    } catch (err: any) {
      toast.error(err.message || 'Failed to create product')
    } finally {
      setCreating(false)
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
      toast.success(`${mockupSide} mockup uploaded`)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Mockup upload failed')
    } finally {
      setUploadingMockup(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleSaveVariants = async () => {
    if (!activeProd) return
    const payload: any[] = []
    for (const c of colors) {
      for (const s of sizes) {
        const key = `${c.id}_${s.id}`
        const existing = (activeProd.builderVariants || []).find(
          (v: any) => v.colorId === c.id && v.sizeId === s.id
        )
        const edit = variantEdits[key]
        payload.push({
          colorId: c.id,
          sizeId: s.id,
          sku: edit?.sku ?? existing?.sku ?? `CRZ-${activeProd.id}-${c.id}-${s.id}`,
          stock: edit?.stock ?? existing?.stock ?? 0,
          additionalPrice: edit?.additionalPrice ?? Number(existing?.additionalPrice ?? 0),
          isActive: edit?.isActive ?? existing?.isActive ?? true,
        })
      }
    }
    setSavingVariants(true)
    try {
      await api.put(`/admin/builder/products/${activeProd.id}/variants`, { variants: payload })
      toast.success('Variant matrix saved')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to save variants')
    } finally {
      setSavingVariants(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Create New Customizable T-Shirt */}
      <form onSubmit={handleCreateProduct} className="bg-card border border-border rounded-xl p-5 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-widest text-foreground">
          Create Customizable Garment Product
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            placeholder="Product Title (e.g. 240 GSM Oversized Tee)"
            value={newProd.title}
            onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <input
            required
            type="number"
            placeholder="Base Price (₹)"
            value={newProd.price}
            onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
          >
            {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Add Product
          </button>
        </div>
      </form>

      {activeProd && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={activeProd.id}
              onChange={(e) => setSelectedProdId(Number(e.target.value))}
              className="px-3 py-2 rounded-lg bg-card border border-border text-xs font-bold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (Base ₹{Number(p.price)})
                </option>
              ))}
            </select>
          </div>

          {/* Color-Specific Mockup Upload */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest">
              Mockup Assets ({activeProd.title})
            </h3>
            <div className="flex flex-wrap items-center gap-3">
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
                className="px-4 py-2 rounded-lg border border-primary text-primary text-xs font-bold uppercase inline-flex items-center gap-1.5"
              >
                {uploadingMockup ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                Upload Mockup
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {(activeProd.builderMockups || []).map((m: any) => (
                <div key={m.id} className="border border-border rounded-lg p-2 bg-background space-y-1.5">
                  <div className="relative aspect-[5/6] bg-muted/40 rounded overflow-hidden">
                    <Image src={resolveImageUrl(m.imageUrl)} alt={m.side} fill className="object-contain" />
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold truncate">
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

          {/* Color x Size Inventory & Price Matrix */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest">
                Color × Size Inventory & Pricing Matrix
              </h3>
              <button
                type="button"
                disabled={savingVariants}
                onClick={handleSaveVariants}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1.5"
              >
                {savingVariants ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Save Matrix
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-[10px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Color</th>
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Delta (₹)</th>
                    <th className="py-2 pr-3">Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {colors.map((c) =>
                    sizes.map((s) => {
                      const key = `${c.id}_${s.id}`
                      const existing = (activeProd.builderVariants || []).find(
                        (v: any) => v.colorId === c.id && v.sizeId === s.id
                      )
                      const current = variantEdits[key] || {
                        sku: existing?.sku || `CRZ-${activeProd.id}-${c.id}-${s.id}`,
                        additionalPrice: Number(existing?.additionalPrice ?? 0),
                        stock: existing?.stock ?? 0,
                        isActive: existing?.isActive ?? true,
                      }
                      return (
                        <tr key={key} className="border-b border-border/50">
                          <td className="py-2 pr-3 font-semibold">{c.name}</td>
                          <td className="py-2 pr-3 font-semibold">{s.name}</td>
                          <td className="py-2 pr-3">
                            <input
                              value={current.sku}
                              onChange={(e) =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [key]: { ...current, sku: e.target.value },
                                }))
                              }
                              className="w-36 px-2 py-1 rounded border border-border bg-background font-mono text-[11px]"
                            />
                          </td>
                          <td className="py-2 pr-3">
                            <input
                              type="number"
                              value={current.additionalPrice}
                              onChange={(e) =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [key]: { ...current, additionalPrice: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1 rounded border border-border bg-background font-mono text-[11px]"
                            />
                          </td>
                          <td className="py-2 pr-3">
                            <input
                              type="number"
                              value={current.stock}
                              onChange={(e) =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [key]: { ...current, stock: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1 rounded border border-border bg-background font-mono text-[11px]"
                            />
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
