'use client'

import Image from 'next/image'
import { Check, Flame, Sparkles, Award } from 'lucide-react'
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
    design.pricingMode === 'INCLUDED'
      ? 'Included'
      : design.pricingMode === 'FREE' || design.extraPrice === 0
      ? 'Free'
      : `+₹${design.extraPrice}`

  const placements = design.compatibility?.allowedPlacements || ['front_centre', 'back_centre']

  return (
    <button
      type="button"
      onClick={() => onSelect(design)}
      className={`group text-left rounded-xl border bg-card overflow-hidden transition-all duration-200 flex flex-col ${
        isSelected
          ? 'border-primary ring-2 ring-primary/30 shadow-lg shadow-primary/10'
          : 'border-border hover:border-primary/50 hover:shadow-md'
      }`}
    >
      <div className="relative aspect-square w-full bg-muted/40 overflow-hidden">
        <Image
          src={thumb}
          alt={design.title}
          fill
          loading="lazy"
          className="object-contain p-3 transition-transform duration-300 group-hover:scale-105"
        />

        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {design.isTrending && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/90 text-white text-[9px] font-black uppercase tracking-wider">
              <Flame size={10} /> Trending
            </span>
          )}
          {design.isBestSeller && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[9px] font-black uppercase tracking-wider">
              <Award size={10} /> Best Seller
            </span>
          )}
          {design.isNewArrival && !design.isTrending && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/90 text-white text-[9px] font-black uppercase tracking-wider">
              <Sparkles size={10} /> New
            </span>
          )}
        </div>

        {isSelected && (
          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow">
            <Check size={14} />
          </div>
        )}
      </div>

      <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-xs font-bold text-foreground line-clamp-1 uppercase tracking-tight">
            {design.title}
          </p>
          <p className="text-[10px] text-muted-foreground line-clamp-1">
            {placements.map((p) => p.replace(/_/g, ' ')).join(' · ')}
          </p>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-mono font-bold text-primary">{priceLabel}</span>
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
            {isSelected ? 'Applied' : 'Select'}
          </span>
        </div>
      </div>
    </button>
  )
}
