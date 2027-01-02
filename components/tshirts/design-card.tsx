'use client'

import Image from 'next/image'
import { Check, Maximize2, X } from 'lucide-react'
import type { BuilderDesign } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface DesignCardProps {
  design: BuilderDesign
  isSelected: boolean
  onSelect: (design: BuilderDesign) => void
  onEditDesign?: () => void
}

function formatDesignTitle(raw: string): string {
  let clean = raw.trim()
  // Clean imported folder patterns like "Vibe Graphic (munchies-club)" -> "Munchies Club"
  const parenMatch = clean.match(/^[A-Za-z0-9&\s]+Graphic\s*\(([^)]+)\)$/i)
  if (parenMatch) {
    clean = parenMatch[1].replace(/[-_]+/g, ' ').trim()
    return clean.replace(/\b\w/g, (ch) => ch.toUpperCase())
  }
  // Shorten auto-numbered timestamps like "Movies Graphic 56202611151416170052" -> "Movies #0052"
  const numMatch = clean.match(/^([A-Za-z0-9&\s]+?)\s*Graphic\s*(\d{8,})$/i)
  if (numMatch) {
    return `${numMatch[1].trim()} #${numMatch[2].slice(-4)}`
  }
  return clean.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function DesignCard({ design, isSelected, onSelect, onEditDesign }: DesignCardProps) {
  const thumb = resolveImageUrl(design.thumbnailUrl || design.previewUrl)
  const displayTitle = formatDesignTitle(design.title)
  const hasExtraPrice = design.pricingMode === 'FIXED' && design.extraPrice > 0
  const badgeLabel = design.isTrending
    ? 'Trending'
    : design.isBestSeller
    ? 'Best Seller'
    : design.isNewArrival
    ? 'New'
    : null

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(design)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(design)
        }
      }}
      className={`group font-[var(--font-body)] text-left border bg-card overflow-hidden transition-all duration-200 flex flex-col cursor-pointer ${
        isSelected
          ? 'border-primary ring-2 ring-primary/80 shadow-md shadow-primary/10'
          : 'border-border/70 hover:border-primary/60'
      }`}
    >
      <div className="relative aspect-square w-full bg-[#151515] overflow-hidden">
        <Image
          src={thumb}
          alt={displayTitle}
          fill
          sizes="(max-width: 768px) 45vw, 220px"
          loading="lazy"
          className="object-contain p-3 transition-transform duration-300 group-hover:scale-105"
        />

        {badgeLabel && (
          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 backdrop-blur-sm border border-white/10 text-[10px] font-bold uppercase tracking-wider text-primary">
            {badgeLabel}
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 right-2 px-2 py-0.5 bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 shadow">
            <Check size={11} /> Applied
          </div>
        )}
      </div>

      <div className="p-2.5 sm:p-3 space-y-1 flex-1 flex flex-col justify-between">
        <p className="text-xs font-semibold text-foreground truncate" title={displayTitle}>
          {displayTitle}
        </p>
        <div className="flex items-center justify-between pt-0.5 gap-2">
          {hasExtraPrice ? (
            <span className="text-xs font-mono font-bold text-primary">+₹{design.extraPrice}</span>
          ) : isSelected && onEditDesign ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEditDesign()
              }}
              className="text-[10px] font-bold uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 size={10} />
              Edit / Zoom
            </button>
          ) : (
            <span />
          )}
          <span
            className={`text-[10px] uppercase tracking-wider font-bold inline-flex items-center gap-1 ${
              isSelected
                ? 'text-primary group-hover:text-destructive'
                : 'text-muted-foreground group-hover:text-primary'
            }`}
          >
            {isSelected ? (
              <>
                <span className="group-hover:hidden">Applied</span>
                <span className="hidden group-hover:inline-flex items-center gap-0.5">
                  <X size={11} /> Remove
                </span>
              </>
            ) : (
              'Apply'
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
