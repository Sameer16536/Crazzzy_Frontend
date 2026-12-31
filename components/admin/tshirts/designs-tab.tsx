'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Plus, Upload, Loader2, Flame, Star, Award, RefreshCw, CheckSquare, Square, FileSpreadsheet } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'

export function AdminDesignsTab({
  designs,
  categories,
  tags,
  colors,
  sizes,
  onRefresh,
}: {
  designs: any[]
  categories: any[]
  tags: any[]
  colors: any[]
  sizes: any[]
  onRefresh: () => Promise<void>
}) {
  const artworkRef = useRef<HTMLInputElement>(null)
  const bulkFilesRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [extraPrice, setExtraPrice] = useState('49')
  const [pricingMode, setPricingMode] = useState('FIXED')
  const [selectedCatIds, setSelectedCatIds] = useState<number[]>([])
  const [tagsInput, setTagsInput] = useState('')
  const [allowedSides, setAllowedSides] = useState<string[]>(['FRONT', 'BACK'])
  const [isTrending, setIsTrending] = useState(false)
  const [isFeatured, setIsFeatured] = useState(false)
  const [artworkFile, setArtworkFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Multi-select Batch Organizer
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [batchCategoryIds, setBatchCategoryIds] = useState<number[]>([])
  const [batchTags, setBatchTags] = useState('')
  const [batchTrending, setBatchTrending] = useState<string>('')

  // Bulk CSV Upload
  const [csvText, setCsvText] = useState(
    'filename,title,categories,tags,extraPrice,placements,isTrending,isFeatured\n'
  )
  const [bulkFiles, setBulkFiles] = useState<File[]>([])
  const [bulkUploading, setBulkUploading] = useState(false)

  const handleCreateDesign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!artworkFile) {
      toast.error('Please select an artwork image file')
      return
    }
    const fd = new FormData()
    fd.append('artwork', artworkFile)
    fd.append('title', title.trim())
    fd.append('pricingMode', pricingMode)
    fd.append('extraPrice', extraPrice)
    fd.append('categoryIds', JSON.stringify(selectedCatIds))
    fd.append(
      'tags',
      JSON.stringify(
        tagsInput
          .split(/[,#]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      )
    )
    fd.append('isTrending', String(isTrending))
    fd.append('isFeatured', String(isFeatured))
    fd.append(
      'compatibility',
      JSON.stringify({
        allowedSides,
        allowedPlacements: allowedSides.includes('FRONT') && allowedSides.includes('BACK')
          ? ['front_centre', 'back_centre']
          : allowedSides.includes('FRONT')
          ? ['front_centre']
          : ['back_centre'],
      })
    )

    setSubmitting(true)
    try {
      await api.upload('/admin/builder/designs', fd)
      toast.success('Design uploaded & published!')
      setTitle('')
      setTagsInput('')
      setArtworkFile(null)
      if (artworkRef.current) artworkRef.current.value = ''
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload design')
    } finally {
      setSubmitting(false)
    }
  }

  const handleBatchApply = async () => {
    if (selectedIds.size === 0) return
    try {
      await api.post('/admin/builder/designs/batch-update', {
        designIds: Array.from(selectedIds),
        addCategoryIds: batchCategoryIds.length ? batchCategoryIds : undefined,
        addTags: batchTags
          ? batchTags
              .split(/[,#]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        isTrending: batchTrending === '' ? undefined : batchTrending === 'true',
      })
      toast.success(`Batch updated ${selectedIds.size} design(s)`)
      setSelectedIds(new Set())
      setBatchTags('')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Batch update failed')
    }
  }

  const handleBulkCsvUpload = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) {
      toast.error('Paste CSV header + at least one row')
      return
    }
    const headers = lines[0].split(',').map((h) => h.trim())
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
      const obj: Record<string, string> = {}
      headers.forEach((h, i) => {
        obj[h] = cols[i] ?? ''
      })
      return obj
    })

    const fd = new FormData()
    fd.append('rows', JSON.stringify(rows))
    bulkFiles.forEach((f) => fd.append('files', f))

    setBulkUploading(true)
    try {
      const res = await api.upload<any>('/admin/builder/designs/bulk-csv', fd)
      const created = (res.data || []).filter((r: any) => r.status === 'created').length
      const updated = (res.data || []).filter((r: any) => r.status === 'updated').length
      const failed = (res.data || []).filter((r: any) => r.status === 'failed').length
      toast.success(`CSV Import: ${created} created, ${updated} updated, ${failed} failed`)
      setBulkFiles([])
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'CSV bulk upload failed')
    } finally {
      setBulkUploading(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Single Design Upload */}
      <form onSubmit={handleCreateDesign} className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-widest">Upload New Design</h2>
          <button
            type="button"
            onClick={async () => {
              await api.post('/admin/builder/rankings/recompute', {})
              toast.success('Trending & Best Seller rankings recomputed!')
              onRefresh()
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-[10px] font-bold uppercase hover:border-primary"
          >
            <RefreshCw size={12} /> Recompute Rankings
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            placeholder="Design Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <select
            value={pricingMode}
            onChange={(e) => setPricingMode(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          >
            <option value="FIXED">Fixed Add Price</option>
            <option value="INCLUDED">Included in Base</option>
            <option value="FREE">Free</option>
          </select>
          <input
            type="number"
            disabled={pricingMode !== 'FIXED'}
            value={extraPrice}
            onChange={(e) => setExtraPrice(e.target.value)}
            placeholder="Extra Price (₹)"
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs disabled:opacity-40"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Categories (Multi-select)</p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 border border-border rounded-lg bg-background">
              {categories.filter((c) => !c.isArchived).map((c) => {
                const active = selectedCatIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCatIds((prev) =>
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

          <div className="space-y-2">
            <input
              placeholder="Tags (comma separated: anime, naruto, dark)"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs"
            />
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isTrending} onChange={(e) => setIsTrending(e.target.checked)} />
                Trending
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Featured
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowedSides.includes('FRONT')}
                  onChange={(e) =>
                    setAllowedSides((prev) =>
                      e.target.checked ? [...prev, 'FRONT'] : prev.filter((s) => s !== 'FRONT')
                    )
                  }
                />
                Front
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowedSides.includes('BACK')}
                  onChange={(e) =>
                    setAllowedSides((prev) =>
                      e.target.checked ? [...prev, 'BACK'] : prev.filter((s) => s !== 'BACK')
                    )
                  }
                />
                Back
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={artworkRef}
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setArtworkFile(e.target.files?.[0] || null)}
            className="text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1.5"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Upload Design
          </button>
        </div>
      </form>

      {/* CSV + Artwork Filename Mapping Bulk Importer */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FileSpreadsheet size={16} className="text-primary" />
          <h3 className="text-xs font-black uppercase tracking-widest">
            Bulk CSV Import + Artwork Mapping
          </h3>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Paste CSV rows matching your Desktop Design filenames (e.g. from <code>designs-manifest.csv</code>) and select the corresponding PNG/JPG files.
        </p>
        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full p-3 rounded-lg bg-background border border-border font-mono text-[11px]"
        />
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={bulkFilesRef}
            type="file"
            multiple
            accept="image/png,image/jpeg"
            onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
            className="text-xs"
          />
          <button
            type="button"
            disabled={bulkUploading}
            onClick={handleBulkCsvUpload}
            className="px-4 py-2 rounded-lg border border-primary text-primary text-xs font-bold uppercase inline-flex items-center gap-1.5"
          >
            {bulkUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            Run Bulk Import ({bulkFiles.length} files)
          </button>
        </div>
      </div>

      {/* Multi-Select Batch Tagging & Category Toolbar */}
      {selectedIds.size > 0 && (
        <div className="sticky top-20 z-20 bg-primary/10 border border-primary rounded-xl p-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-black uppercase text-primary">
            {selectedIds.size} Selected
          </span>
          <input
            placeholder="Add tags (comma separated)"
            value={batchTags}
            onChange={(e) => setBatchTags(e.target.value)}
            className="px-3 py-1.5 rounded bg-background border border-border text-xs"
          />
          <select
            value={batchTrending}
            onChange={(e) => setBatchTrending(e.target.value)}
            className="px-3 py-1.5 rounded bg-background border border-border text-xs"
          >
            <option value="">Trending: Unchanged</option>
            <option value="true">Mark Trending</option>
            <option value="false">Unmark Trending</option>
          </select>
          <select
            onChange={(e) => {
              const id = Number(e.target.value)
              if (id && !batchCategoryIds.includes(id)) setBatchCategoryIds([...batchCategoryIds, id])
            }}
            className="px-3 py-1.5 rounded bg-background border border-border text-xs"
          >
            <option value="">+ Add Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleBatchApply}
            className="px-4 py-1.5 rounded bg-primary text-primary-foreground text-xs font-black uppercase"
          >
            Apply Batch
          </button>
        </div>
      )}

      {/* Designs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {designs.map((d) => {
          const checked = selectedIds.has(d.id)
          const thumb = d.assets?.[0]?.thumbnailUrl || d.assets?.[0]?.previewUrl
          return (
            <div
              key={d.id}
              className={`border rounded-xl p-2.5 bg-card space-y-2 ${
                checked ? 'border-primary ring-2 ring-primary/30' : 'border-border'
              } ${!d.isActive ? 'opacity-50' : ''}`}
            >
              <div className="relative aspect-square rounded-lg bg-muted/40 overflow-hidden">
                {thumb && (
                  <Image src={resolveImageUrl(thumb)} alt={d.title} fill className="object-contain p-2" />
                )}
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(d.id)) next.delete(d.id)
                      else next.add(d.id)
                      return next
                    })
                  }
                  className="absolute top-1.5 left-1.5 p-1 rounded bg-background/80 border border-border"
                >
                  {checked ? <CheckSquare size={14} className="text-primary" /> : <Square size={14} />}
                </button>
              </div>
              <div>
                <p className="text-xs font-bold truncate">{d.title}</p>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {d.code} · {d.pricingMode === 'FIXED' ? `₹${d.extraPrice}` : d.pricingMode}
                </p>
              </div>
              <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/50">
                <button
                  type="button"
                  title="Toggle Trending"
                  onClick={async () => {
                    await api.put(`/admin/builder/designs/${d.id}`, { isTrending: !d.isTrending })
                    onRefresh()
                  }}
                  className={`p-1 rounded ${d.isTrending ? 'text-orange-500' : 'text-muted-foreground/40'}`}
                >
                  <Flame size={13} />
                </button>
                <button
                  type="button"
                  title="Toggle Featured"
                  onClick={async () => {
                    await api.put(`/admin/builder/designs/${d.id}`, { isFeatured: !d.isFeatured })
                    onRefresh()
                  }}
                  className={`p-1 rounded ${d.isFeatured ? 'text-primary' : 'text-muted-foreground/40'}`}
                >
                  <Star size={13} />
                </button>
                <button
                  type="button"
                  title="Toggle Best Seller"
                  onClick={async () => {
                    await api.put(`/admin/builder/designs/${d.id}`, { isBestSeller: !d.isBestSeller })
                    onRefresh()
                  }}
                  className={`p-1 rounded ${d.isBestSeller ? 'text-emerald-500' : 'text-muted-foreground/40'}`}
                >
                  <Award size={13} />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.put(`/admin/builder/designs/${d.id}`, { isActive: !d.isActive })
                    onRefresh()
                  }}
                  className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-border"
                >
                  {d.isActive ? 'Live' : 'Off'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
