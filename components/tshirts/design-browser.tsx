'use client'

import { useState, useEffect, useMemo } from 'react'
import { Search, ChevronRight, Tag as TagIcon, Loader2 } from 'lucide-react'
import { DesignCard } from './design-card'
import type { BuilderDesign, DesignCategoryNode, DesignTag } from './types'

interface DesignBrowserProps {
  categoryTree: DesignCategoryNode[]
  tags: DesignTag[]
  designs: BuilderDesign[]
  loadingDesigns: boolean
  page: number
  totalPages: number
  selectedCategorySlug: string | null
  selectedTagSlug: string | null
  searchQuery: string
  sortBy: string
  appliedDesignIds: Set<number>
  onSelectCategory: (slug: string | null) => void
  onSelectTag: (slug: string | null) => void
  onSearchChange: (q: string) => void
  onSortChange: (sort: string) => void
  onPageChange: (page: number) => void
  onSelectDesign: (design: BuilderDesign) => void
}

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'trending', label: 'Trending' },
  { value: 'bestsellers', label: 'Best Sellers' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'New Arrivals' },
  { value: 'featured', label: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

function findPathToSlug(nodes: DesignCategoryNode[], slug: string): DesignCategoryNode[] | null {
  for (const node of nodes) {
    if (node.slug === slug) return [node]
    if (node.children?.length) {
      const childPath = findPathToSlug(node.children, slug)
      if (childPath) return [node, ...childPath]
    }
  }
  return null
}

export function DesignBrowser({
  categoryTree,
  tags,
  designs,
  loadingDesigns,
  page,
  totalPages,
  selectedCategorySlug,
  selectedTagSlug,
  searchQuery,
  sortBy,
  appliedDesignIds,
  onSelectCategory,
  onSelectTag,
  onSearchChange,
  onSortChange,
  onPageChange,
  onSelectDesign,
}: DesignBrowserProps) {
  const [localSearch, setLocalSearch] = useState(searchQuery)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchQuery) {
        onSearchChange(localSearch)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [localSearch, searchQuery, onSearchChange])

  const breadcrumbPath = useMemo(() => {
    if (!selectedCategorySlug) return []
    return findPathToSlug(categoryTree, selectedCategorySlug) || []
  }, [categoryTree, selectedCategorySlug])

  const currentLevelChildren = useMemo(() => {
    if (!breadcrumbPath.length) return []
    return breadcrumbPath[breadcrumbPath.length - 1].children || []
  }, [breadcrumbPath])

  return (
    <div className="space-y-4">
      {/* Top Category Row (Matches Excalidraw horizontal category strip) */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider shrink-0 border transition-all ${
              !selectedCategorySlug
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-foreground border-border hover:border-primary/40'
            }`}
          >
            All Designs
          </button>
          {categoryTree.map((cat) => {
            const isActiveBranch = breadcrumbPath[0]?.slug === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider shrink-0 border transition-all ${
                  isActiveBranch
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-foreground border-border hover:border-primary/40'
                }`}
              >
                {cat.name}
              </button>
            )
          })}
        </div>

        {/* Nested Subcategory Breadcrumb & Drilldown */}
        {breadcrumbPath.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/60">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className="hover:text-primary font-semibold"
              >
                All
              </button>
              {breadcrumbPath.map((node) => (
                <span key={node.id} className="inline-flex items-center gap-1">
                  <ChevronRight size={12} />
                  <button
                    type="button"
                    onClick={() => onSelectCategory(node.slug)}
                    className={`font-semibold ${
                      node.slug === selectedCategorySlug ? 'text-primary' : 'hover:text-foreground'
                    }`}
                  >
                    {node.name}
                  </button>
                </span>
              ))}
            </div>

            {currentLevelChildren.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {currentLevelChildren.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectCategory(sub.slug)}
                    className="px-3 py-1 rounded-lg bg-muted/60 hover:bg-primary/15 border border-border hover:border-primary/40 text-[11px] font-semibold transition-colors"
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search + Sort Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search designs, themes, tags..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-background border border-border text-xs focus:outline-none focus:border-primary"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort designs"
            className="px-3 py-2 rounded-lg bg-background border border-border text-xs font-semibold focus:outline-none focus:border-primary"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Independent Tags Strip */}
        {tags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
            <TagIcon size={12} className="text-muted-foreground shrink-0" />
            {tags.slice(0, 18).map((tag) => {
              const active = selectedTagSlug === tag.slug
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => onSelectTag(active ? null : tag.slug)}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 border transition-colors ${
                    active
                      ? 'bg-primary/15 border-primary text-primary'
                      : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  #{tag.name}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Design Cards Grid */}
      {loadingDesigns ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={28} className="animate-spin text-primary" />
        </div>
      ) : designs.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-bold text-foreground">No matching designs found</p>
          <p className="text-xs text-muted-foreground">
            Try clearing a tag or category filter, or upload your own artwork.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {designs.map((design) => (
            <DesignCard
              key={design.id}
              design={design}
              isSelected={appliedDesignIds.has(design.id)}
              onSelect={onSelectDesign}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs font-mono text-muted-foreground">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-border text-xs font-bold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
