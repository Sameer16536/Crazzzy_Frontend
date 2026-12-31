'use client'

import Image from 'next/image'
import { Check, X } from 'lucide-react'
import type { BuilderDesign } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface DesignCardProps {
  design: BuilderDesign
  isSelected: boolean
  onSelect: (design: BuilderDesign) => void
}

export function DesignCard({ design, isSelected, onSelect }: DesignCardProps) {
  const thumb = resolveImageUrl(design.thumbnailUrl || design.previewUrl)
  const hasExtraPrice = design.pricingMode === 'FIXED' && design.extraPrice > 0
  const badgeLabel = design.isTrending
    ? 'Trending'
    : design.isBestSeller
    ? 'Best Seller'
    : design.isNewArrival
    ? 'New'
    : null

  return (
    <button
      type="button"
      onClick={() => onSelect(design)}
      className={`group font-[var(--font-body)] text-left border bg-card overflow-hidden transition-all duration-200 flex flex-col cursor-pointer ${
        isSelected
          ? 'border-primary ring-2 ring-primary/80 shadow-md shadow-primary/10'
          : 'border-border/70 hover:border-primary/60'
      }`}
    >
      <div className="relative aspect-square w-full bg-[#151515] overflow-hidden">
        <Image
          src={thumb}
          alt={design.title}
          fill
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
        <p className="text-xs font-semibold text-foreground truncate" title={design.title}>
          {design.title}
        </p>
        <div className="flex items-center justify-between pt-1 gap-2">
          {hasExtraPrice ? (
            <span className="text-xs font-mono font-bold text-primary">+₹{design.extraPrice}</span>
          ) : (
            <span className="text-[11px] text-muted-foreground">Base print</span>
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
    </button>
  )
}
