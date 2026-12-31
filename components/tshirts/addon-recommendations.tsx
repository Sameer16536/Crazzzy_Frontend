'use client'

import Image from 'next/image'
import { Plus, Check, Sparkles } from 'lucide-react'
import type { BuilderAddon, CanvasLayer } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface AddonRecommendationsProps {
  addons: BuilderAddon[]
  appliedLayers: CanvasLayer[]
  onToggleAddon: (addon: BuilderAddon) => void
}

export function AddonRecommendations({
  addons,
  appliedLayers,
  onToggleAddon,
}: AddonRecommendationsProps) {
  if (!addons || addons.length === 0) return null

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={15} className="text-primary" />
          <h3 className="text-xs font-black uppercase tracking-widest text-foreground">
            Recommended Add-ons (Sleeves, Logos & Extras)
          </h3>
        </div>
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
          Optional upgrades
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {addons.map((addon) => {
          const isAdded = appliedLayers.some(
            (l) => l.layerType === 'ADDON' && l.addonId === addon.id
          )
          return (
            <div
              key={addon.id}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                isAdded
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-background hover:border-primary/40'
              }`}
            >
              <div className="relative w-12 h-12 rounded-lg bg-muted/50 border border-border shrink-0 overflow-hidden">
                {addon.previewUrl ? (
                  <Image
                    src={resolveImageUrl(addon.previewUrl)}
                    alt={addon.name}
                    fill
                    className="object-contain p-1"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-muted-foreground">
                    {addon.addonType}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground truncate">{addon.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {addon.compatibilityLabel}
                </p>
                <p className="text-xs font-mono font-bold text-primary mt-0.5">
                  +₹{addon.price}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleAddon(addon)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0 inline-flex items-center gap-1 transition-all ${
                  isAdded
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card hover:border-primary text-foreground'
                }`}
              >
                {isAdded ? (
                  <>
                    <Check size={12} /> Added
                  </>
                ) : (
                  <>
                    <Plus size={12} /> Add
                  </>
                )}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
