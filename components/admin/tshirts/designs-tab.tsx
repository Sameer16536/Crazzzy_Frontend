'use client'

import { useState, useRef, useMemo } from 'react'
import Image from 'next/image'
import {
  Plus,
  Upload,
  Loader2,
  Flame,
  Star,
  Award,
  RefreshCw,
  CheckSquare,
  Square,
  FileSpreadsheet,
  Pencil,
  Trash2,
  FolderInput,
  Search,
  Save,
} from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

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
  const editArtworkRef = useRef<HTMLInputElement>(null)

  // Create form
  const [title, setTitle] = useState('')
  const [extraPrice, setExtraPrice] = useState('0')
  const [pricingMode, setPricingMode] = useState('INCLUDED')
  const [selectedCatIds, setSelectedCatIds] = useState<number[]>([])
  const [tagsInput, setTagsInput] = useState('')
  const [allowedSides, setAllowedSides] = useState<string[]>(['FRONT', 'BACK'])
  const [isTrending, setIsTrending] = useState(false)
  const [isFeatured, setIsFeatured] = useState(false)
  const [artworkFile, setArtworkFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Filter & search inside admin list
  const [filterCategoryId, setFilterCategoryId] = useState<string>('ALL')
  const [filterSearch, setFilterSearch] = useState('')

  // Multi-select Batch Organizer (Move / Add Category / Tag / Flags)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [moveCategoryId, setMoveCategoryId] = useState<string>('')
  const [addCategoryId, setAddCategoryId] = useState<string>('')
  const [batchTags, setBatchTags] = useState('')
  const [batchTrending, setBatchTrending] = useState<string>('')
  const [batchRunning, setBatchRunning] = useState(false)

  // Edit single design modal (Full CRUD + Move Category)
  const [editingDesign, setEditingDesign] = useState<any | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPricingMode, setEditPricingMode] = useState('INCLUDED')
  const [editExtraPrice, setEditExtraPrice] = useState('0')
  const [editPriority, setEditPriority] = useState('0')
  const [editCatIds, setEditCatIds] = useState<number[]>([])
  const [editTagsInput, setEditTagsInput] = useState('')
  const [editSides, setEditSides] = useState<string[]>(['FRONT', 'BACK'])
  const [editTrending, setEditTrending] = useState(false)
  const [editFeatured, setEditFeatured] = useState(false)
  const [editBestSeller, setEditBestSeller] = useState(false)
  const [editNewArrival, setEditNewArrival] = useState(false)
  const [editArtworkFile, setEditArtworkFile] = useState<File | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  // Bulk CSV Upload
  const [csvText, setCsvText] = useState(
    'filename,title,categories,tags,extraPrice,placements,isTrending,isFeatured\n'
  )
  const [bulkFiles, setBulkFiles] = useState<File[]>([])
  const [bulkUploading, setBulkUploading] = useState(false)

  const filteredDesigns = useMemo(() => {
    return designs.filter((d) => {
      if (filterCategoryId === 'UNCATEGORIZED') {
        if (d.categories && d.categories.length > 0) return false
      } else if (filterCategoryId !== 'ALL') {
        const catNum = Number(filterCategoryId)
        if (!d.categories?.some((c: any) => (c.categoryId ?? c.category?.id) === catNum)) {
          return false
        }
      }
      if (filterSearch.trim()) {
        const q = filterSearch.toLowerCase()
        const matchTitle = d.title?.toLowerCase().includes(q)
        const matchCode = d.code?.toLowerCase().includes(q)
        const matchTag = d.tags?.some((t: any) => t.tag?.name?.toLowerCase().includes(q))
        if (!matchTitle && !matchCode && !matchTag) return false
      }
      return true
    })
  }, [designs, filterCategoryId, filterSearch])

  const openEditDesign = (d: any) => {
    setEditingDesign(d)
    setEditTitle(d.title || '')
    setEditDescription(d.description || '')
    setEditPricingMode(d.pricingMode || 'INCLUDED')
    setEditExtraPrice(String(d.extraPrice ?? 0))
    setEditPriority(String(d.manualPriority ?? 0))
    setEditCatIds((d.categories || []).map((c: any) => c.categoryId ?? c.category?.id).filter(Boolean))
    setEditTagsInput((d.tags || []).map((t: any) => t.tag?.name).filter(Boolean).join(', '))
    setEditSides(d.compatibility?.allowedSides || ['FRONT', 'BACK'])
    setEditTrending(Boolean(d.isTrending))
    setEditFeatured(Boolean(d.isFeatured))
    setEditBestSeller(Boolean(d.isBestSeller))
    setEditNewArrival(Boolean(d.isNewArrival))
    setEditArtworkFile(null)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDesign) return
    const fd = new FormData()
    fd.append('title', editTitle.trim())
    fd.append('description', editDescription)
    fd.append('pricingMode', editPricingMode)
    fd.append('extraPrice', editPricingMode === 'FIXED' ? editExtraPrice : '0')
    fd.append('manualPriority', editPriority)
    fd.append('categoryIds', JSON.stringify(editCatIds))
    fd.append(
      'tags',
      JSON.stringify(
        editTagsInput
          .split(/[,#]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      )
    )
    fd.append('isTrending', String(editTrending))
    fd.append('isFeatured', String(editFeatured))
    fd.append('isBestSeller', String(editBestSeller))
    fd.append('isNewArrival', String(editNewArrival))
    fd.append(
      'compatibility',
      JSON.stringify({
        allowedSides: editSides,
        allowedPlacements:
          editSides.includes('FRONT') && editSides.includes('BACK')
            ? ['front_centre', 'back_centre']
            : editSides.includes('FRONT')
            ? ['front_centre']
            : ['back_centre'],
      })
    )
    if (editArtworkFile) fd.append('artwork', editArtworkFile)

    setSavingEdit(true)
    try {
      await api.uploadPut(`/admin/builder/designs/${editingDesign.id}`, fd)
      toast.success('Design updated!')
      setEditingDesign(null)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update design')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteDesign = async (d: any) => {
    if (!window.confirm(`Delete "${d.title}"? If ordered before, it will be safely archived.`)) return
    try {
      const res = await api.delete<any>(`/admin/builder/designs/${d.id}`)
      toast.success(res.message || 'Design deleted')
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(d.id)
        return next
      })
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete design')
    }
  }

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
    fd.append('extraPrice', pricingMode === 'FIXED' ? extraPrice : '0')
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
        allowedPlacements:
          allowedSides.includes('FRONT') && allowedSides.includes('BACK')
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
    setBatchRunning(true)
    try {
      await api.post('/admin/builder/designs/batch-update', {
        designIds: Array.from(selectedIds),
        replaceCategoryIds: moveCategoryId ? [Number(moveCategoryId)] : undefined,
        addCategoryIds: !moveCategoryId && addCategoryId ? [Number(addCategoryId)] : undefined,
        addTags: batchTags
          ? batchTags
              .split(/[,#]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        isTrending: batchTrending === '' ? undefined : batchTrending === 'true',
      })
      toast.success(
        moveCategoryId
          ? `Moved ${selectedIds.size} design(s) to new category`
          : `Updated ${selectedIds.size} design(s)`
      )
      setSelectedIds(new Set())
      setMoveCategoryId('')
      setAddCategoryId('')
      setBatchTags('')
      setBatchTrending('')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Batch update failed')
    } finally {
      setBatchRunning(false)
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
            <option value="INCLUDED">Included in Base (₹899/₹999)</option>
            <option value="FIXED">Extra Price (+₹)</option>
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
          rows={3}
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

      {/* Admin Library Filter Bar */}
      <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="Filter designs by title, code, tag..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-background border border-border text-xs"
            />
          </div>
          <select
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-background border border-border text-xs font-semibold"
          >
            <option value="ALL">All Categories ({designs.length})</option>
            <option value="UNCATEGORIZED">Uncategorized</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name} ({c._count?.designs ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (selectedIds.size === filteredDesigns.length && filteredDesigns.length > 0) {
                setSelectedIds(new Set())
              } else {
                setSelectedIds(new Set(filteredDesigns.map((d) => d.id)))
              }
            }}
            className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold"
          >
            {selectedIds.size === filteredDesigns.length && filteredDesigns.length > 0
              ? 'Deselect All'
              : `Select Visible (${filteredDesigns.length})`}
          </button>
        </div>
      </div>

      {/* Multi-Select Batch Move Category / Tagging Toolbar */}
      {selectedIds.size > 0 && (
        <div className="sticky top-20 z-20 bg-card border-2 border-primary rounded-xl p-4 shadow-xl flex flex-wrap items-center gap-3">
          <span className="text-xs font-black uppercase text-primary">
            {selectedIds.size} Selected
          </span>
          <div className="flex items-center gap-1.5">
            <FolderInput size={14} className="text-primary" />
            <select
              value={moveCategoryId}
              onChange={(e) => {
                setMoveCategoryId(e.target.value)
                if (e.target.value) setAddCategoryId('')
              }}
              className="px-3 py-1.5 rounded bg-background border border-border text-xs font-semibold"
            >
              <option value="">Move To Category (replaces current)...</option>
              {categories.filter((c) => !c.isArchived).map((c) => (
                <option key={c.id} value={c.id}>
                  Move → {c.name}
                </option>
              ))}
            </select>
          </div>
          <select
            value={addCategoryId}
            disabled={Boolean(moveCategoryId)}
            onChange={(e) => setAddCategoryId(e.target.value)}
            className="px-3 py-1.5 rounded bg-background border border-border text-xs disabled:opacity-40"
          >
            <option value="">Or Also Add To Category...</option>
            {categories.filter((c) => !c.isArchived).map((c) => (
              <option key={c.id} value={c.id}>
                + {c.name}
              </option>
            ))}
          </select>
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
          <button
            type="button"
            disabled={batchRunning}
            onClick={handleBatchApply}
            className="px-4 py-1.5 rounded bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1"
          >
            {batchRunning && <Loader2 size={12} className="animate-spin" />}
            Apply Batch
          </button>
        </div>
      )}

      {/* Designs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filteredDesigns.map((d) => {
          const checked = selectedIds.has(d.id)
          const thumb = d.assets?.[0]?.thumbnailUrl || d.assets?.[0]?.previewUrl
          const catNames = (d.categories || []).map((c: any) => c.category?.name).filter(Boolean)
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
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  <button
                    type="button"
                    title="Edit or move category"
                    onClick={() => openEditDesign(d)}
                    className="p-1 rounded bg-background/85 border border-border text-foreground hover:text-primary"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    title="Delete design"
                    onClick={() => handleDeleteDesign(d)}
                    className="p-1 rounded bg-background/85 border border-border text-foreground hover:text-destructive"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold truncate">{d.title}</p>
                <p className="text-[10px] font-mono text-muted-foreground truncate">
                  {catNames.length ? catNames.join(', ') : 'Uncategorized'}
                </p>
                <p className="text-[10px] font-mono text-primary">
                  {d.pricingMode === 'FIXED' ? `+₹${d.extraPrice}` : d.pricingMode}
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

      {/* Edit Design Modal (Move Categories, Edit Tags, Price, Artwork, Flags) */}
      <Dialog open={Boolean(editingDesign)} onOpenChange={(o) => !o && setEditingDesign(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase">
              Edit Design & Move Categories
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Title</span>
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Description</span>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                Categories (Check/Uncheck to Move Design)
              </span>
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg border border-border bg-background max-h-32 overflow-y-auto">
                {categories.filter((c) => !c.isArchived).map((c) => {
                  const active = editCatIds.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setEditCatIds((prev) =>
                          active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                        active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {c.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Pricing Mode</span>
                <select
                  value={editPricingMode}
                  onChange={(e) => setEditPricingMode(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="INCLUDED">Included</option>
                  <option value="FIXED">Extra Price</option>
                  <option value="FREE">Free</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Extra ₹</span>
                <input
                  type="number"
                  disabled={editPricingMode !== 'FIXED'}
                  value={editExtraPrice}
                  onChange={(e) => setEditExtraPrice(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-background border border-border disabled:opacity-40"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Priority</span>
                <input
                  type="number"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-background border border-border"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Tags (comma separated)</span>
              <input
                value={editTagsInput}
                onChange={(e) => setEditTagsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={editTrending} onChange={(e) => setEditTrending(e.target.checked)} />
                Trending
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={editBestSeller} onChange={(e) => setEditBestSeller(e.target.checked)} />
                Best Seller
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={editFeatured} onChange={(e) => setEditFeatured(e.target.checked)} />
                Featured
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={editNewArrival} onChange={(e) => setEditNewArrival(e.target.checked)} />
                New Arrival
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Replace Artwork (Optional)</span>
              <input
                ref={editArtworkRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setEditArtworkFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </label>

            <button
              type="submit"
              disabled={savingEdit}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-black uppercase inline-flex items-center justify-center gap-1.5"
            >
              {savingEdit ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Changes
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
