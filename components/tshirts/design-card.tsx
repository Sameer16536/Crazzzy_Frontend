'use client'

import Image from 'next/image'
import { Check } from 'lucide-react'
import type { BuilderDesign } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface DesignCardProps {
  design: BuilderDesign
  isSelected: boolean
  onSelect: (design: BuilderDesign) => void
}

export function DesignCard({ design, isSelected, onSelect }: DesignCardProps) {
  const thumb = resolveImageUrl(design.thumbnailUrl || design.previewUrl)
  const priceLabel =
    design.pricingMode === 'FIXED' && design.extraPrice > 0
      ? `+₹${design.extraPrice}`
      : 'Included'

  return (
    <button
      type="button"
      onClick={() => onSelect(design)}
      className={`group text-left border bg-card overflow-hidden transition-all duration-200 flex flex-col ${
        isSelected
          ? 'border-primary ring-1 ring-primary'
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

        {(design.isTrending || design.isBestSeller || design.isNewArrival) && (
          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 backdrop-blur-sm border border-white/10 text-[9px] font-black uppercase tracking-widest text-primary">
            {design.isTrending ? 'Trending' : design.isBestSeller ? 'Best Seller' : 'New'}
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 right-2 w-6 h-6 bg-primary text-primary-foreground flex items-center justify-center">
            <Check size={13} />
          </div>
        )}
      </div>

      <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
        <p className="text-xs font-bold text-foreground line-clamp-1 uppercase tracking-wide">
          {design.title}
        </p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] font-mono font-bold text-primary">{priceLabel}</span>
          <span className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">
            {isSelected ? 'Applied' : 'Apply'}
          </span>
        </div>
      </div>
    </button>
  )
}
