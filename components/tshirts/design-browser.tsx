'use client'

import { useState, useEffect, useMemo } from 'react'
import { Search, ChevronRight, Tag as TagIcon } from 'lucide-react'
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
  activeSide: 'FRONT' | 'BACK'
  onSelectCategory: (slug: string | null) => void
  onSelectTag: (slug: string | null) => void
  onSearchChange: (q: string) => void
  onSortChange: (sort: string) => void
  onPageChange: (page: number) => void
  onSelectDesign: (design: BuilderDesign) => void
  onEditDesign?: () => void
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
  activeSide,
  onSelectCategory,
  onSelectTag,
  onSearchChange,
  onSortChange,
  onPageChange,
  onSelectDesign,
  onEditDesign,
}: DesignBrowserProps) {
  const [localSearch, setLocalSearch] = useState(searchQuery)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchQuery) onSearchChange(localSearch)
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

  // Clean tags strictly (no test strings or giant unbroken tokens)
  const cleanTags = useMemo(
    () =>
      tags
        .filter((t) => t.name && t.name.length <= 24 && !/^(test\d*|all\d+)$/i.test(t.name.trim()))
        .slice(0, 14),
    [tags]
  )

  return (
    <section
      id="artwork-library"
      className="space-y-5 pt-6 border-t border-border/60 font-[var(--font-body)] scroll-mt-24"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Artwork Library · Applying to {activeSide}
          </p>
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-foreground font-sans">
            Choose Your Design
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            All library artworks included in the base print price (₹899 1-side · ₹999 2-side).
          </p>
        </div>

        {/* Search + Sort */}
        <div className="flex flex-col sm:flex-row gap-2 sm:w-auto w-full">
          <div className="relative sm:w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search designs..."
              className="w-full pl-9 pr-3 py-2.5 bg-card border border-border text-xs focus:outline-none focus:border-primary"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sort designs"
            className="px-3 py-2.5 bg-card border border-border text-xs font-semibold focus:outline-none focus:border-primary"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Strip */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider shrink-0 border transition-all ${
              !selectedCategorySlug
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-foreground border-border hover:border-primary/50'
            }`}
          >
            All
          </button>
          {categoryTree.map((cat) => {
            const isActiveBranch = breadcrumbPath[0]?.slug === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`px-3.5 py-2 text-xs font-bold uppercase tracking-wider shrink-0 border transition-all ${
                  isActiveBranch
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-foreground border-border hover:border-primary/50'
                }`}
              >
                {cat.name}
              </button>
            )
          })}
        </div>

        {/* Subcategory drilldown */}
        {breadcrumbPath.length > 0 && currentLevelChildren.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {breadcrumbPath.map((node) => (
              <span key={node.id} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => onSelectCategory(node.slug)}
                  className="font-semibold text-primary"
                >
                  {node.name}
                </button>
                <ChevronRight size={12} />
              </span>
            ))}
            {currentLevelChildren.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectCategory(sub.slug)}
                className="px-3 py-1 bg-muted/50 hover:bg-primary/15 border border-border text-xs font-medium"
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}

        {/* Scoped Tags */}
        {cleanTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pr-2 scrollbar-hide">
            <TagIcon size={12} className="text-muted-foreground shrink-0" />
            {selectedTagSlug && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="px-2.5 py-1 text-[11px] font-semibold shrink-0 border border-primary/40 bg-primary/10 text-primary"
              >
                All Tags ×
              </button>
            )}
            {cleanTags.map((tag) => {
              const active = selectedTagSlug === tag.slug
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => onSelectTag(active ? null : tag.slug)}
                  className={`px-2.5 py-1 text-[11px] font-medium shrink-0 max-w-[140px] truncate border transition-colors ${
                    active
                      ? 'bg-primary/15 border-primary text-primary font-semibold'
                      : 'bg-card border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  #{tag.name}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Design Cards Grid (Skeleton while fetching — never flashes empty state mid-load!) */}
      {loadingDesigns ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="border border-border/60 bg-card overflow-hidden animate-pulse">
              <div className="aspect-square bg-muted/50" />
              <div className="p-3 space-y-2">
                <div className="h-3 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : designs.length === 0 ? (
        <div className="bg-card border border-border p-10 text-center space-y-3">
          <p className="text-sm font-bold text-foreground">
            No designs match your current filter
          </p>
          <p className="text-xs text-muted-foreground">
            Try switching categories, clearing tags, or resetting your search.
          </p>
          {(selectedCategorySlug || selectedTagSlug || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory(null)
                onSelectTag(null)
                setLocalSearch('')
                onSearchChange('')
              }}
              className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {designs.map((design) => (
            <DesignCard
              key={design.id}
              design={design}
              isSelected={appliedDesignIds.has(design.id)}
              onSelect={onSelectDesign}
              onEditDesign={onEditDesign}
            />
          ))}
        </div>
      )}

      {!loadingDesigns && designs.length > 0 && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-4 py-2 border border-border text-xs font-semibold disabled:opacity-40 hover:border-primary/60"
          >
            Previous
          </button>
          <span className="text-xs font-mono text-muted-foreground">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-4 py-2 border border-border text-xs font-semibold disabled:opacity-40 hover:border-primary/60"
          >
            Next
          </button>
        </div>
      )}
    </section>
  )
}
