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
    <div className="bg-card border border-border/70 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-primary" />
          <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground">
            Optional Add-Ons (Logos &amp; Sleeves)
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {addons.map((addon) => {
          const isAdded = appliedLayers.some(
            (l) => l.layerType === 'ADDON' && l.addonId === addon.id
          )
          return (
            <div
              key={addon.id}
              className={`flex items-center gap-3 p-3 border transition-all ${
                isAdded
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-background hover:border-primary/40'
              }`}
            >
              <div className="relative w-12 h-12 bg-muted/40 border border-border shrink-0 overflow-hidden">
                {addon.previewUrl ? (
                  <Image
                    src={resolveImageUrl(addon.previewUrl)}
                    alt={addon.name}
                    fill
                    className="object-contain p-1"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[9px] font-black uppercase text-muted-foreground">
                    {addon.addonType === 'LOGO' ? 'LOGO' : 'SLEEVE'}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground truncate">
                  {addon.name}
                </p>
                <p className="text-xs font-mono font-bold text-primary mt-0.5">
                  +₹{addon.price}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleAddon(addon)}
                className={`px-3.5 py-2 text-[10px] font-black uppercase tracking-widest shrink-0 inline-flex items-center gap-1 transition-all ${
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
