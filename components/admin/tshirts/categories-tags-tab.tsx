'use client'

import { useState } from 'react'
import { Plus, Archive, Tag, FolderTree } from 'lucide-react'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'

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
            Nested Design Categories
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

        <div className="space-y-2 max-h-[460px] overflow-y-auto">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className={`flex items-center justify-between p-2.5 rounded-lg border ${
                cat.isArchived ? 'opacity-50 border-border/40 bg-muted/20' : 'border-border bg-background'
              }`}
            >
              <div>
                <p className="text-xs font-bold">{getCatLabel(cat)}</p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  /{cat.slug} · {cat._count?.designs || 0} designs · Order {cat.displayOrder}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                  title="Archive/Unarchive safely"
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
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div className="lg:col-span-5 bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tag size={16} className="text-primary" />
          <h2 className="text-xs font-black uppercase tracking-widest">Design Tags</h2>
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
    </div>
  )
}
