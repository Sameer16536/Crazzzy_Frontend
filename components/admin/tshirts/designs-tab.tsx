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
  CheckSquare,
  Square,
  FileSpreadsheet,
  Pencil,
  Trash2,
  FolderInput,
  Search,
  Save,
  Sparkles,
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

  // Modal triggers
  const [uploadOpen, setUploadOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)

  // Create form
  const [title, setTitle] = useState('')
  const [extraPrice, setExtraPrice] = useState('0')
  const [pricingMode, setPricingMode] = useState('INCLUDED')
  const [selectedCatIds, setSelectedCatIds] = useState<number[]>([])
  const [tagsInput, setTagsInput] = useState('')
  const [allowedSides, setAllowedSides] = useState<string[]>(['FRONT', 'BACK'])
  const [isTrending, setIsTrending] = useState(false)
  const [isNewArrival, setIsNewArrival] = useState(true)
  const [artworkFile, setArtworkFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Filter & search inside admin list
  const [filterCategoryId, setFilterCategoryId] = useState<string>('ALL')
  const [filterSearch, setFilterSearch] = useState('')

  // Multi-select Batch Organizer
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [moveCategoryId, setMoveCategoryId] = useState<string>('')
  const [batchTags, setBatchTags] = useState('')
  const [batchRunning, setBatchRunning] = useState(false)

  // Edit single design modal
  const [editingDesign, setEditingDesign] = useState<any | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPricingMode, setEditPricingMode] = useState('INCLUDED')
  const [editExtraPrice, setEditExtraPrice] = useState('0')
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
    setEditPricingMode(d.pricingMode || 'INCLUDED')
    setEditExtraPrice(String(d.extraPrice ?? 0))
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
    fd.append('pricingMode', editPricingMode)
    fd.append('extraPrice', editPricingMode === 'FIXED' ? editExtraPrice : '0')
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

  const handleQuickToggleFlag = async (designId: number, flag: string, currentVal: boolean) => {
    try {
      await api.post('/admin/builder/designs/batch-update', {
        designIds: [designId],
        [flag]: !currentVal,
      })
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update flag')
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
      toast.error('Please select a PNG or JPG artwork file')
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
    fd.append('isNewArrival', String(isNewArrival))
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
      setUploadOpen(false)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload design')
    } finally {
      setSubmitting(false)
    }
  }

  const handleBatchMove = async () => {
    if (selectedIds.size === 0) return
    if (!moveCategoryId && !batchTags.trim()) {
      toast.info('Pick a destination category or add tags first')
      return
    }
    setBatchRunning(true)
    try {
      await api.post('/admin/builder/designs/batch-update', {
        designIds: Array.from(selectedIds),
        replaceCategoryIds: moveCategoryId ? [Number(moveCategoryId)] : undefined,
        addTags: batchTags
          ? batchTags
              .split(/[,#]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      })
      toast.success(`Updated ${selectedIds.size} design(s)`)
      setSelectedIds(new Set())
      setMoveCategoryId('')
      setBatchTags('')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Batch update failed')
    } finally {
      setBatchRunning(false)
    }
  }

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return
    if (!window.confirm(`Delete or archive ${selectedIds.size} selected design(s)?`)) return
    setBatchRunning(true)
    try {
      await Promise.all(
        Array.from(selectedIds).map((id) => api.delete(`/admin/builder/designs/${id}`))
      )
      toast.success(`Removed ${selectedIds.size} design(s)`)
      setSelectedIds(new Set())
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Some designs could not be removed')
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
      toast.success(`Imported ${res.data?.importedCount || 0} designs cleanly!`)
      setBulkFiles([])
      if (bulkFilesRef.current) bulkFilesRef.current.value = ''
      setBulkOpen(false)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Bulk CSV import failed')
    } finally {
      setBulkUploading(false)
    }
  }

  const toggleSelected = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAllVisible = () => {
    if (selectedIds.size === filteredDesigns.length && filteredDesigns.length > 0) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredDesigns.map((d) => d.id)))
    }
  }

  return (
    <div className="space-y-5 font-[var(--font-body)]">
      {/* Top Action & Filter Bar */}
      <div className="bg-card border border-border rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">
              Design Library ({filteredDesigns.length} of {designs.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Tip: Upload transparent PNG cutouts for crisp printing on White, Lavender &amp; Yellow tees.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="px-3.5 py-2 rounded-lg border border-border bg-background hover:border-primary text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet size={14} /> Bulk Import
            </button>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:opacity-90"
            >
              <Plus size={15} /> Upload Design
            </button>
          </div>
        </div>

        {/* Search + Category Pills */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-border/50">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setFilterCategoryId('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 border transition-colors ${
                filterCategoryId === 'ALL'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              All ({designs.length})
            </button>
            {categories
              .filter((c) => !c.isArchived)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFilterCategoryId(String(c.id))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 border transition-colors ${
                    filterCategoryId === String(c.id)
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            <button
              type="button"
              onClick={() => setFilterCategoryId('UNCATEGORIZED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 border transition-colors ${
                filterCategoryId === 'UNCATEGORIZED'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              Uncategorized
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Search title or #tag..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-background border border-border text-xs"
              />
            </div>
            <button
              type="button"
              onClick={selectAllVisible}
              className="px-3 py-1.5 rounded-lg border border-border bg-background hover:border-primary text-xs font-semibold"
            >
              {selectedIds.size === filteredDesigns.length && filteredDesigns.length > 0
                ? 'Clear'
                : 'Select All'}
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Batch Bar (Visible ONLY when 1+ designs checked!) */}
      {selectedIds.size > 0 && (
        <div className="sticky top-4 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-card border-2 border-primary shadow-xl text-xs">
          <span className="font-bold text-primary">
            {selectedIds.size} design{selectedIds.size > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={moveCategoryId}
              onChange={(e) => setMoveCategoryId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs"
            >
              <option value="">Move to category...</option>
              {categories
                .filter((c) => !c.isArchived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <input
              placeholder="Add #tags (optional)"
              value={batchTags}
              onChange={(e) => setBatchTags(e.target.value)}
              className="w-36 px-2.5 py-1.5 rounded-lg bg-background border border-border text-xs"
            />
            <button
              type="button"
              disabled={batchRunning}
              onClick={handleBatchMove}
              className="px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center gap-1"
            >
              <FolderInput size={13} /> Apply Move
            </button>
            <button
              type="button"
              disabled={batchRunning}
              onClick={handleBatchDelete}
              className="px-3 py-1.5 rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10 font-semibold inline-flex items-center gap-1"
            >
              <Trash2 size={13} /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Design Cards Grid */}
      {filteredDesigns.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-bold text-foreground">No designs found</p>
          <p className="text-xs text-muted-foreground">
            Upload your first design or clear your search filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {filteredDesigns.map((d) => {
            const thumb = d.assets?.[0]?.thumbnailUrl || d.assets?.[0]?.previewUrl
            const selected = selectedIds.has(d.id)
            const catNames = (d.categories || [])
              .map((c: any) => c.category?.name)
              .filter(Boolean)
              .join(', ')

            return (
              <div
                key={d.id}
                className={`border rounded-xl overflow-hidden bg-card flex flex-col justify-between transition-all ${
                  selected ? 'border-primary ring-2 ring-primary/40' : 'border-border'
                }`}
              >
                <div>
                  <div
                    onClick={() => toggleSelected(d.id)}
                    className="relative aspect-square bg-[#151515] cursor-pointer group"
                  >
                    {thumb ? (
                      <Image
                        src={resolveImageUrl(thumb)}
                        alt={d.title}
                        fill
                        className="object-contain p-2.5"
                      />
                    ) : null}
                    <div className="absolute top-2 left-2">
                      {selected ? (
                        <CheckSquare size={17} className="text-primary bg-black/80 rounded" />
                      ) : (
                        <Square size={17} className="text-white/70 bg-black/50 rounded opacity-70 group-hover:opacity-100" />
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 space-y-1.5">
                    <p className="text-xs font-bold text-foreground line-clamp-1">{d.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {catNames || 'Uncategorized'}
                    </p>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleQuickToggleFlag(d.id, 'isTrending', d.isTrending)}
                        title="Toggle Trending"
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 border ${
                          d.isTrending
                            ? 'bg-orange-500/15 border-orange-500/40 text-orange-400'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Flame size={10} /> Trend
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickToggleFlag(d.id, 'isBestSeller', d.isBestSeller)}
                        title="Toggle Best Seller"
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 border ${
                          d.isBestSeller
                            ? 'bg-yellow-500/15 border-yellow-500/40 text-yellow-400'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Award size={10} /> Best
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickToggleFlag(d.id, 'isNewArrival', d.isNewArrival)}
                        title="Toggle New Badge"
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 border ${
                          d.isNewArrival
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Sparkles size={10} /> New
                      </button>
                    </div>
                  </div>
                </div>

                <div className="px-2.5 pb-2.5 pt-1.5 border-t border-border/50 flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-primary text-[11px]">
                    {d.pricingMode === 'FIXED' && Number(d.extraPrice) > 0
                      ? `+₹${Number(d.extraPrice)}`
                      : 'Base'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditDesign(d)}
                      className="px-2 py-1 rounded border border-border hover:border-primary text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Pencil size={11} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDesign(d)}
                      aria-label={`Delete ${d.title}`}
                      className="p-1 rounded border border-border text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Design Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto font-[var(--font-body)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase font-sans">
              Upload New Design
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDesign} className="space-y-4 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Design Name *</span>
              <input
                required
                placeholder="e.g. Itachi — Red Moon"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <div className="space-y-1">
              <span className="font-semibold text-muted-foreground">Categories</span>
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg border border-border bg-background max-h-32 overflow-y-auto">
                {categories
                  .filter((c) => !c.isArchived)
                  .map((c) => {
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
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {c.name}
                      </button>
                    )
                  })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Pricing</span>
                <select
                  value={pricingMode}
                  onChange={(e) => setPricingMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="INCLUDED">Included in Base Price</option>
                  <option value="FIXED">Extra Fee (+₹)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Extra Price (₹)</span>
                <input
                  type="number"
                  disabled={pricingMode !== 'FIXED'}
                  value={extraPrice}
                  onChange={(e) => setExtraPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border disabled:opacity-40"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Tags (comma separated)</span>
              <input
                placeholder="anime, itachi, uchiha"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(e) => setIsNewArrival(e.target.checked)}
                />
                Mark as New
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isTrending}
                  onChange={(e) => setIsTrending(e.target.checked)}
                />
                Mark as Trending
              </label>
            </div>

            <div className="space-y-1">
              <span className="font-semibold text-muted-foreground block">Artwork File (Transparent PNG preferred) *</span>
              <input
                ref={artworkRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => setArtworkFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-bold uppercase inline-flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Upload &amp; Publish Design
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bulk CSV Import Modal */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-w-xl font-[var(--font-body)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase font-sans">
              Bulk Upload Designs (CSV + Files)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              Select all image files and paste CSV metadata matching each <code>filename</code>.
            </p>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 rounded-lg bg-background border border-border font-mono text-[11px]"
            />
            <input
              ref={bulkFilesRef}
              type="file"
              multiple
              accept="image/png,image/jpeg"
              onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
              className="w-full text-xs"
            />
            {bulkFiles.length > 0 && (
              <p className="text-primary font-semibold">{bulkFiles.length} image(s) ready</p>
            )}
            <button
              type="button"
              disabled={bulkUploading}
              onClick={handleBulkCsvUpload}
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-bold uppercase inline-flex items-center justify-center gap-2"
            >
              {bulkUploading ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
              Run Bulk Import
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Single Design Modal */}
      <Dialog open={Boolean(editingDesign)} onOpenChange={(o) => !o && setEditingDesign(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto font-[var(--font-body)]">
          <DialogHeader>
            <DialogTitle className="text-base font-black uppercase font-sans">
              Edit Design
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Design Name</span>
              <input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>

            <div className="space-y-1">
              <span className="font-semibold text-muted-foreground">Categories</span>
              <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg border border-border bg-background max-h-32 overflow-y-auto">
                {categories
                  .filter((c) => !c.isArchived)
                  .map((c) => {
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
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {c.name}
                      </button>
                    )
                  })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Pricing Mode</span>
                <select
                  value={editPricingMode}
                  onChange={(e) => setEditPricingMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="INCLUDED">Included in Base</option>
                  <option value="FIXED">Extra Fee (+₹)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-muted-foreground">Extra ₹</span>
                <input
                  type="number"
                  disabled={editPricingMode !== 'FIXED'}
                  value={editExtraPrice}
                  onChange={(e) => setEditExtraPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border disabled:opacity-40"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-muted-foreground">Tags (comma separated)</span>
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
              <span className="font-semibold text-muted-foreground">Replace Image (Optional)</span>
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
              className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-bold uppercase inline-flex items-center justify-center gap-1.5"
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
