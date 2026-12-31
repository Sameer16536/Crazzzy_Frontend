'use client'

import { useState } from 'react'
import { Ruler, Minus, Plus, Check, AlertCircle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import type { BuilderColor, BuilderSize, BuilderVariant, PrintZone } from './types'

interface VariantSelectorProps {
  colors: BuilderColor[]
  sizes: BuilderSize[]
  variants: BuilderVariant[]
  selectedColorId: number | null
  selectedSizeId: number | null
  quantity: number
  onSelectColor: (colorId: number) => void
  onSelectSize: (sizeId: number) => void
  onChangeQuantity: (qty: number) => void
  activePrintZones: PrintZone[]
}

export function VariantSelector({
  colors,
  sizes,
  variants,
  selectedColorId,
  selectedSizeId,
  quantity,
  onSelectColor,
  onSelectSize,
  onChangeQuantity,
  activePrintZones,
}: VariantSelectorProps) {
  const [sizeChartOpen, setSizeChartOpen] = useState(false)

  const selectedColor = colors.find((c) => c.id === selectedColorId)
  const selectedSize = sizes.find((s) => s.id === selectedSizeId)
  const activeVariant = variants.find(
    (v) => v.colorId === selectedColorId && v.sizeId === selectedSizeId
  )

  const frontZone = activePrintZones.find((z) => z.placementKey === 'front_centre')

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-6">
      {/* Colors */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
            Color
          </span>
          <span className="text-xs font-bold text-foreground">{selectedColor?.name || 'Select'}</span>
        </div>
        <div className="flex flex-wrap gap-3">
          {colors.map((color) => {
            const isSelected = color.id === selectedColorId
            const hasStockForColor = variants.some(
              (v) => v.colorId === color.id && v.isActive && v.stock > 0
            )
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                disabled={!hasStockForColor}
                onClick={() => onSelectColor(color.id)}
                className={`relative w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center ${
                  isSelected
                    ? 'border-primary scale-110 ring-2 ring-primary/30'
                    : 'border-border hover:scale-105'
                } ${!hasStockForColor ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                style={{ backgroundColor: color.hexCode }}
                aria-label={color.name}
              >
                {isSelected && (
                  <Check
                    size={15}
                    className={
                      color.hexCode.toLowerCase() === '#f5f5f5' ||
                      color.hexCode.toLowerCase() === '#ffffff'
                        ? 'text-black'
                        : 'text-white'
                    }
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Sizes + Size Chart */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
            Size
          </span>
          <Dialog open={sizeChartOpen} onOpenChange={setSizeChartOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline uppercase tracking-wider"
              >
                <Ruler size={13} />
                Size Chart
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle className="uppercase tracking-wider text-base font-black">
                  T-Shirt Size & Print Area Guide
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground uppercase text-[10px]">
                      <th className="py-2 pr-3">Size</th>
                      <th className="py-2 pr-3">Chest (in)</th>
                      <th className="py-2 pr-3">Length (in)</th>
                      <th className="py-2 pr-3">Shoulder (in)</th>
                      <th className="py-2">Max Print Area</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sizes.map((s) => (
                      <tr key={s.id} className="border-b border-border/50">
                        <td className="py-2.5 pr-3 font-bold">{s.name}</td>
                        <td className="py-2.5 pr-3">{s.measurements?.chestInches ?? '—'}</td>
                        <td className="py-2.5 pr-3">{s.measurements?.lengthInches ?? '—'}</td>
                        <td className="py-2.5 pr-3">{s.measurements?.shoulderInches ?? '—'}</td>
                        <td className="py-2.5 font-mono">
                          {s.measurements?.maxPrintW && s.measurements?.maxPrintH
                            ? `${s.measurements.maxPrintW} × ${s.measurements.maxPrintH} in`
                            : 'Standard'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {sizes.map((size) => {
            const variant = variants.find(
              (v) => v.colorId === selectedColorId && v.sizeId === size.id
            )
            const inStock = Boolean(variant && variant.isActive && variant.stock > 0)
            const isSelected = size.id === selectedSizeId
            return (
              <button
                key={size.id}
                type="button"
                disabled={!inStock}
                onClick={() => onSelectSize(size.id)}
                className={`px-2.5 py-2 rounded-lg border text-xs font-bold transition-all ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : inStock
                    ? 'border-border bg-background hover:border-primary/50 text-foreground'
                    : 'border-border/40 bg-muted/30 text-muted-foreground/40 line-through cursor-not-allowed'
                }`}
              >
                {size.name}
              </button>
            )
          })}
        </div>

        {selectedSize && frontZone && (
          <p className="text-[11px] text-muted-foreground">
            Max front print area for <span className="font-semibold text-foreground">{selectedSize.name}</span>:{' '}
            <span className="font-mono text-primary font-semibold">
              {frontZone.maxWidthInches}&quot; × {frontZone.maxHeightInches}&quot;
            </span>
          </p>
        )}
      </div>

      {/* Stock & Quantity */}
      <div className="space-y-3 pt-2 border-t border-border">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
            Quantity
          </span>
          {activeVariant ? (
            <span
              className={`text-[11px] font-bold ${
                activeVariant.stock > 5 ? 'text-emerald-500' : 'text-amber-500'
              }`}
            >
              {activeVariant.stock > 0 ? `${activeVariant.stock} in stock` : 'Out of stock'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] text-destructive font-semibold">
              <AlertCircle size={12} /> Unavailable combination
            </span>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40">
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
            className="p-2.5 text-foreground hover:text-primary disabled:opacity-40"
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
          >
            <Minus size={14} />
          </button>
          <span className="px-4 text-sm font-bold tabular-nums">{quantity}</span>
          <button
            type="button"
            onClick={() =>
              onChangeQuantity(Math.min(activeVariant?.stock || 10, quantity + 1))
            }
            className="p-2.5 text-foreground hover:text-primary disabled:opacity-40"
            disabled={!activeVariant || quantity >= activeVariant.stock}
            aria-label="Increase quantity"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
