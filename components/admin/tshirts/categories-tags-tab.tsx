'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Plus, Archive, Tag, FolderTree, Pencil, Trash2, Save, Loader2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function AdminCategoriesTagsTab({
  categories,
  tags,
  onRefresh,
}: {
  categories: any[]
  tags: any[]
  onRefresh: () => Promise<void>
}) {
  const [catName, setCatName] = useState('')
  const [parentId, setParentId] = useState<string>('')
  const [displayOrder, setDisplayOrder] = useState('0')
  const [tagName, setTagName] = useState('')

  // Edit category modal state
  const [editingCat, setEditingCat] = useState<any | null>(null)
  const [editName, setEditName] = useState('')
  const [editParentId, setEditParentId] = useState('')
  const [editOrder, setEditOrder] = useState('0')
  const [editDescription, setEditDescription] = useState('')
  const [editThumb, setEditThumb] = useState<File | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const editThumbRef = useRef<HTMLInputElement>(null)

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName.trim()) return
    try {
      const fd = new FormData()
      fd.append('name', catName.trim())
      if (parentId) fd.append('parentId', parentId)
      fd.append('displayOrder', displayOrder)
      await api.upload('/admin/builder/categories', fd)
      toast.success('Design category created')
      setCatName('')
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create category')
    }
  }

  const openEditModal = (cat: any) => {
    setEditingCat(cat)
    setEditName(cat.name || '')
    setEditParentId(cat.parentId ? String(cat.parentId) : '')
    setEditOrder(String(cat.displayOrder ?? 0))
    setEditDescription(cat.description || '')
    setEditThumb(null)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCat || !editName.trim()) return
    const fd = new FormData()
    fd.append('name', editName.trim())
    fd.append('parentId', editParentId || '')
    fd.append('displayOrder', editOrder)
    fd.append('description', editDescription)
    if (editThumb) fd.append('thumbnail', editThumb)

    setSavingEdit(true)
    try {
      await api.uploadPut(`/admin/builder/categories/${editingCat.id}`, fd)
      toast.success('Category updated')
      setEditingCat(null)
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update category')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteCategory = async (cat: any) => {
    if (!window.confirm(`Delete category "${cat.name}"? Categories with designs will be safely archived instead.`)) {
      return
    }
    try {
      const res = await api.delete<any>(`/admin/builder/categories/${cat.id}`)
      toast.success(res.message || 'Category deleted')
      await onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete category')
    }
  }

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tagName.trim()) return
    try {
      await api.post('/admin/builder/tags', { name: tagName.trim() })
      toast.success('Tag created')
      setTagName('')
      onRefresh()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create tag')
    }
  }

  const getCatLabel = (cat: any): string => {
    if (!cat.parentId) return cat.name
    const parent = categories.find((c) => c.id === cat.parentId)
    return parent ? `${getCatLabel(parent)} › ${cat.name}` : cat.name
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Categories */}
      <div className="lg:col-span-7 bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FolderTree size={16} className="text-primary" />
          <h2 className="text-xs font-black uppercase tracking-widest">
            Nested Design Categories (Full CRUD)
          </h2>
        </div>

        <form onSubmit={handleCreateCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            required
            placeholder="Category / Subcategory name"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs"
          >
            <option value="">Top-Level Root</option>
            {categories
              .filter((c) => !c.isArchived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  Parent: {getCatLabel(c)}
                </option>
              ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center justify-center gap-1"
          >
            <Plus size={14} /> Add
          </button>
        </form>

        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border ${
                cat.isArchived ? 'opacity-50 border-border/40 bg-muted/20' : 'border-border bg-background'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {cat.thumbnailUrl && (
                  <div className="relative w-9 h-9 rounded border border-border overflow-hidden shrink-0">
                    <Image src={resolveImageUrl(cat.thumbnailUrl)} alt={cat.name} fill className="object-cover" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{getCatLabel(cat)}</p>
                  <p className="text-[10px] text-muted-foreground font-mono truncate">
                    /{cat.slug} · {cat._count?.designs || 0} designs · Order {cat.displayOrder}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const fd = new FormData()
                    fd.append('isActive', String(!cat.isActive))
                    await api.uploadPut(`/admin/builder/categories/${cat.id}`, fd)
                    onRefresh()
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                    cat.isActive ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {cat.isActive ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  title="Edit category"
                  onClick={() => openEditModal(cat)}
                  className="p-1.5 rounded border border-border text-muted-foreground hover:text-primary"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  title={cat.isArchived ? 'Restore category' : 'Archive category'}
                  onClick={async () => {
                    await api.patch(`/admin/builder/categories/${cat.id}/archive`, {
                      isArchived: !cat.isArchived,
                    })
                    onRefresh()
                  }}
                  className="p-1.5 rounded border border-border text-muted-foreground hover:text-amber-500"
                >
                  <Archive size={13} />
                </button>
                <button
                  type="button"
                  title="Delete category"
                  onClick={() => handleDeleteCategory(cat)}
                  className="p-1.5 rounded border border-border text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div className="lg:col-span-5 bg-card border border-border rounded-xl p-5 space-y-4 font-[var(--font-body)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider">Design Tags</h2>
          </div>
          {tags.some((t) => (t._count?.designs || 0) === 0 || /test\d*|all\d+/i.test(t.name) || t.name.length > 24) && (
            <button
              type="button"
              onClick={async () => {
                const junk = tags.filter(
                  (t) =>
                    (t._count?.designs || 0) === 0 ||
                    /^(test\d*|all\d+)$/i.test(t.name.trim()) ||
                    t.name.length > 24
                )
                if (!window.confirm(`Delete ${junk.length} unused/test tag(s)?`)) return
                await Promise.all(junk.map((t) => api.delete(`/admin/builder/tags/${t.id}`)))
                toast.success(`Cleaned ${junk.length} tag(s)`)
                onRefresh()
              }}
              className="px-2.5 py-1 rounded border border-destructive/40 text-destructive hover:bg-destructive/10 text-[11px] font-semibold"
            >
              Clean Unused / Test Tags
            </button>
          )}
        </div>

        <form onSubmit={handleCreateTag} className="flex gap-2">
          <input
            required
            placeholder="Tag name (e.g. naruto, vintage)"
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg bg-background border border-border text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-black uppercase inline-flex items-center gap-1"
          >
            <Plus size={14} /> Add
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {tags.map((t) => (
            <div
              key={t.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-background text-xs"
            >
              <span className="font-semibold">#{t.name}</span>
              <span className="text-[10px] text-muted-foreground">({t._count?.designs || 0})</span>
              <button
                type="button"
                onClick={async () => {
                  await api.delete(`/admin/builder/tags/${t.id}`)
                  onRefresh()
                }}
                className="text-muted-foreground hover:text-destructive font-bold"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Edit Category Modal */}
      <Dialog open={Boolean(editingCat)} onOpenChange={(o) => !o && setEditingCat(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase">Edit Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Name</span>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Parent Category</span>
              <select
                value={editParentId}
                onChange={(e) => setEditParentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              >
                <option value="">Top-Level Root</option>
                {categories
                  .filter((c) => c.id !== editingCat?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCatLabel(c)}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Display Order</span>
              <input
                type="number"
                value={editOrder}
                onChange={(e) => setEditOrder(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Description</span>
              <input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-background border border-border"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">Thumbnail Image</span>
              <input
                ref={editThumbRef}
                type="file"
                accept="image/*"
                onChange={(e) => setEditThumb(e.target.files?.[0] || null)}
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
