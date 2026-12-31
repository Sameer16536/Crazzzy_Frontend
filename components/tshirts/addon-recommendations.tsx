'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Check, Sparkles, ChevronDown, X } from 'lucide-react'
import type { BuilderAddon, CanvasLayer } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

export type AddonSlotKey = 'left_chest' | 'both_sleeves'

interface AddonRecommendationsProps {
  addons: BuilderAddon[]
  appliedLayers: CanvasLayer[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onToggleAddon: (addon: BuilderAddon, slotKey: AddonSlotKey) => void
  onClearSlot: (slotKey: AddonSlotKey) => void
}

const SLOTS: { key: AddonSlotKey; label: string; hint: string }[] = [
  { key: 'left_chest', label: 'Chest Logo', hint: 'Left chest' },
  { key: 'both_sleeves', label: 'Sleeves (L + R)', hint: 'Both sleeves' },
]

export function AddonRecommendations({
  addons,
  appliedLayers,
  open,
  onOpenChange,
  onToggleAddon,
  onClearSlot,
}: AddonRecommendationsProps) {
  const addedLayers = appliedLayers.filter((l) => l.layerType === 'ADDON')
  const [selectedSlot, setSelectedSlot] = useState<AddonSlotKey>('left_chest')

  if (!addons || addons.length === 0) return null

  const chestLayer = addedLayers.find((l) => l.placementKey === 'left_chest')
  const sleeveLayer = addedLayers.find(
    (l) => l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve'
  )

  const activeSlotLayer = selectedSlot === 'left_chest' ? chestLayer : sleeveLayer
  const activeCustomizationsCount = (chestLayer ? 1 : 0) + (sleeveLayer ? 1 : 0)
  const emblemsTotal = (chestLayer?.price || 0) + (sleeveLayer?.price || 0)

  const imageAddons = addons.filter((a) => Boolean(a.previewUrl))
  const visibleAddons = imageAddons.length > 0 ? imageAddons : addons

  return (
    <section id="addons-section" className="bg-card border border-border/70 font-[var(--font-body)] scroll-mt-24">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-muted/20 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles size={15} className="text-primary shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
              Optional Add-Ons · Left Chest Logo &amp; Sleeves
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {activeCustomizationsCount > 0
                ? `${activeCustomizationsCount} add-on${activeCustomizationsCount > 1 ? 's' : ''} applied (+₹${emblemsTotal})`
                : 'Left Chest Logo (+₹70) · Both Sleeves Pair L+R (+₹70)'}
            </p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className={`text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="px-5 pb-5 pt-4 border-t border-border/50 space-y-4">
          {/* Step 1: Two Slots (Left Chest OR Both Sleeves) */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              1. Pick Placement (+₹70)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {SLOTS.map((slot) => {
                const isCurrent = selectedSlot === slot.key
                const placed = slot.key === 'left_chest' ? chestLayer : sleeveLayer
                return (
                  <div
                    key={slot.key}
                    className={`flex items-center justify-between border px-3 py-2.5 text-xs transition-all ${
                      isCurrent
                        ? 'border-primary bg-primary text-primary-foreground font-bold'
                        : placed
                        ? 'border-primary/60 bg-primary/10 text-foreground font-semibold'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedSlot(slot.key)}
                      className="flex-1 text-left"
                    >
                      <span className="block leading-tight">{slot.label}</span>
                      <span
                        className={`text-[10px] font-normal ${
                          isCurrent ? 'text-primary-foreground/85' : 'text-muted-foreground'
                        }`}
                      >
                        {slot.hint} · +₹70
                      </span>
                    </button>
                    {placed && (
                      <button
                        type="button"
                        onClick={() => onClearSlot(slot.key)}
                        title={`Remove ${slot.label}`}
                        className={`ml-1.5 p-1 shrink-0 ${
                          isCurrent
                            ? 'text-primary-foreground/80 hover:text-primary-foreground'
                            : 'text-primary hover:text-destructive'
                        }`}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Step 2: Shared Emblem Gallery */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                2. Tap any emblem for{' '}
                <span className="text-primary">
                  {selectedSlot === 'left_chest' ? 'Left Chest' : 'Both Left & Right Sleeves'}
                </span>
              </p>
              {activeSlotLayer && (
                <button
                  type="button"
                  onClick={() => onClearSlot(selectedSlot)}
                  className="text-[11px] font-semibold text-destructive hover:underline"
                >
                  Clear {selectedSlot === 'left_chest' ? 'Logo' : 'Sleeves'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {visibleAddons.map((addon) => {
                const isAppliedHere = activeSlotLayer?.addonId === addon.id
                return (
                  <button
                    key={addon.id}
                    type="button"
                    onClick={() => onToggleAddon(addon, selectedSlot)}
                    title={`${addon.name} (+₹${addon.price})`}
                    className={`group relative border bg-background overflow-hidden transition-all text-left cursor-pointer ${
                      isAppliedHere
                        ? 'border-primary ring-2 ring-primary/70'
                        : 'border-border hover:border-primary/60'
                    }`}
                  >
                    <div className="relative aspect-square w-full bg-[#151515] overflow-hidden">
                      {addon.previewUrl ? (
                        <Image
                          src={resolveImageUrl(addon.previewUrl)}
                          alt={addon.name}
                          fill
                          loading="lazy"
                          className="object-contain p-2 transition-transform duration-200 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-muted-foreground">
                          {addon.addonType}
                        </div>
                      )}
                      {isAppliedHere && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 bg-primary text-primary-foreground flex items-center justify-center">
                          <Check size={11} />
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-mono font-bold text-primary">+₹{addon.price}</span>
                      <span className="text-[10px] text-muted-foreground font-semibold">
                        {isAppliedHere ? 'Remove' : 'Apply'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
