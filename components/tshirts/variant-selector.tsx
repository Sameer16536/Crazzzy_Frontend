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
import type { BuilderColor, BuilderSize, BuilderVariant } from './types'

interface VariantSelectorProps {
  colors: BuilderColor[]
  sizes: BuilderSize[]
  variants: BuilderVariant[]
  sizeChartData?: {
    fitType?: string
    note?: string
    columns: string[]
    rows: { sizeCode: string; values: string[] }[]
  } | null
  selectedColorId: number | null
  selectedSizeId: number | null
  quantity: number
  hasTwoSides?: boolean
  onSelectColor: (colorId: number) => void
  onSelectSize: (sizeId: number) => void
  onChangeQuantity: (qty: number) => void
  onJumpToAddons?: () => void
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65
}

export function VariantSelector({
  colors,
  sizes,
  variants,
  sizeChartData,
  selectedColorId,
  selectedSizeId,
  quantity,
  hasTwoSides = false,
  onSelectColor,
  onSelectSize,
  onChangeQuantity,
  onJumpToAddons,
}: VariantSelectorProps) {
  const [sizeChartOpen, setSizeChartOpen] = useState(false)

  const selectedColor = colors.find((c) => c.id === selectedColorId)
  const productColors = colors.filter((c) =>
    variants.some((v) => v.colorId === c.id && v.isActive)
  )
  const visibleColors = productColors.length > 0 ? productColors : colors
  const productSizes = sizes.filter((s) =>
    variants.some((v) => v.sizeId === s.id && v.isActive)
  )
  const visibleSizes = productSizes.length > 0 ? productSizes : sizes
  const activeVariant = variants.find(
    (v) => v.colorId === selectedColorId && v.sizeId === selectedSizeId
  )

  // Strip any internal "Max Print Area" column so customers only see garment sizing
  const filteredChart = sizeChartData?.columns && sizeChartData?.rows
    ? (() => {
        const dropIndices = new Set<number>()
        sizeChartData.columns.forEach((col, i) => {
          if (col.toLowerCase().includes('print')) dropIndices.add(i)
        })
        return {
          note: sizeChartData.note,
          columns: sizeChartData.columns.filter((_, i) => !dropIndices.has(i)),
          rows: sizeChartData.rows.map((r) => ({
            ...r,
            values: r.values.filter((_, i) => !dropIndices.has(i)),
          })),
        }
      })()
    : null

  return (
    <div className="bg-card border border-border/70 p-5 space-y-6 font-[var(--font-body)]">
      {/* Colors */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Garment Color
          </span>
          <span className="text-xs font-semibold text-foreground">
            {selectedColor?.name || 'Select'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {visibleColors.map((color) => {
            const isSelected = color.id === selectedColorId
            const hasStock = variants.some(
              (v) => v.colorId === color.id && v.isActive && v.stock > 0
            )
            const isLight = isLightHex(color.hexCode)
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                disabled={!hasStock}
                onClick={() => onSelectColor(color.id)}
                className={`relative w-9 h-9 rounded-full border transition-all flex items-center justify-center ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-background scale-105'
                    : 'border-black/25 dark:border-white/30 hover:scale-105'
                } ${!hasStock ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                style={{ backgroundColor: color.hexCode }}
                aria-label={color.name}
              >
                {isSelected && (
                  <Check size={14} className={isLight ? 'text-black' : 'text-white'} />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Sizes + Size Chart */}
      <div className="space-y-3 pt-4 border-t border-border/60">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Size
          </span>
          <Dialog open={sizeChartOpen} onOpenChange={setSizeChartOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                <Ruler size={13} />
                Size Chart
              </button>
            </DialogTrigger>
            <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-xl max-h-[85dvh] overflow-y-auto font-[var(--font-body)]">
              <DialogHeader>
                <DialogTitle className="uppercase tracking-wider text-base font-black font-sans">
                  Garment Size Guide
                </DialogTitle>
              </DialogHeader>
              <div className="overflow-x-auto space-y-2">
                {filteredChart?.note && (
                  <p className="text-xs text-muted-foreground">{filteredChart.note}</p>
                )}
                {filteredChart ? (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground uppercase text-[11px]">
                        {filteredChart.columns.map((col, i) => (
                          <th key={i} className="py-2 pr-3">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredChart.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-b border-border/50">
                          {row.values.map((val, cIdx) => (
                            <td key={cIdx} className={`py-2.5 pr-3 ${cIdx === 0 ? 'font-bold' : ''}`}>
                              {val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground uppercase text-[11px]">
                        <th className="py-2 pr-3">Size</th>
                        <th className="py-2 pr-3">Chest (in)</th>
                        <th className="py-2 pr-3">Length (in)</th>
                        <th className="py-2">Shoulder (in)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleSizes.map((s) => (
                        <tr key={s.id} className="border-b border-border/50">
                          <td className="py-2.5 pr-3 font-bold">{s.name}</td>
                          <td className="py-2.5 pr-3">{s.measurements?.chestInches ?? '—'}</td>
                          <td className="py-2.5 pr-3">{s.measurements?.lengthInches ?? '—'}</td>
                          <td className="py-2.5">{s.measurements?.shoulderInches ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          {visibleSizes.map((size) => {
            const variant = variants.find(
              (v) => v.colorId === selectedColorId && v.sizeId === size.id
            )
            const inStock = Boolean(variant && variant.isActive && variant.stock > 0)
            const isSelected = size.id === selectedSizeId
            const ageHint = size.measurements?.age
              ? String(size.measurements.age).replace(/\s*Years?/i, 'Y').replace(/\s*yrs?/i, 'Y')
              : null

            return (
              <button
                key={size.id}
                type="button"
                disabled={!inStock}
                onClick={() => onSelectSize(size.id)}
                className={`min-h-[42px] px-2 py-1.5 border text-xs font-bold transition-all flex flex-col items-center justify-center leading-tight ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : inStock
                    ? 'border-border bg-background hover:border-primary/60 text-foreground'
                    : 'border-border/40 bg-muted/30 text-muted-foreground/40 line-through cursor-not-allowed'
                }`}
              >
                <span>{size.name}</span>
                {ageHint && (
                  <span
                    className={`text-[9px] font-medium ${
                      isSelected ? 'text-primary-foreground/85' : 'text-muted-foreground'
                    }`}
                  >
                    {ageHint}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Quantity + Stock Row */}
      <div className="pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
            Quantity
          </span>
          <div className="inline-flex items-center border border-border bg-background">
            <button
              type="button"
              onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
              className="w-10 h-10 flex items-center justify-center text-foreground hover:text-primary disabled:opacity-40"
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
            >
              <Minus size={14} />
            </button>
            <span className="w-10 text-center text-sm font-bold tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={() =>
                onChangeQuantity(Math.min(activeVariant?.stock || 10, quantity + 1))
              }
              className="w-10 h-10 flex items-center justify-center text-foreground hover:text-primary disabled:opacity-40"
              disabled={!activeVariant || quantity >= activeVariant.stock}
              aria-label="Increase quantity"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        <div className="text-right">
          {activeVariant ? (
            <span className="text-xs font-semibold text-primary">
              {activeVariant.stock > 0 ? 'In Stock · Ready to Print' : 'Out of Stock'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-destructive font-semibold">
              <AlertCircle size={13} /> Unavailable
            </span>
          )}
        </div>
      </div>

      {/* Active Tier Pricing Highlight */}
      <div className="pt-4 border-t border-border/60 grid grid-cols-3 gap-2 text-xs">
        <div
          className={`px-3 py-2 border flex sm:flex-col justify-between gap-1 ${
            !hasTwoSides
              ? 'border-primary/70 bg-primary/10 text-foreground'
              : 'border-border/60 bg-background/50 text-muted-foreground'
          }`}
        >
          <span className="text-[11px] font-semibold">1-Side Print</span>
          <span className="font-mono font-bold text-foreground">₹899</span>
        </div>
        <div
          className={`px-3 py-2 border flex sm:flex-col justify-between gap-1 ${
            hasTwoSides
              ? 'border-primary/70 bg-primary/10 text-foreground'
              : 'border-border/60 bg-background/50 text-muted-foreground'
          }`}
        >
          <span className="text-[11px] font-semibold">2-Side (Front+Back)</span>
          <span className="font-mono font-bold text-primary">₹999</span>
        </div>
        <button
          type="button"
          onClick={onJumpToAddons}
          className="px-3 py-2 border border-border/60 hover:border-primary bg-background/50 hover:bg-primary/10 flex sm:flex-col justify-between gap-1 text-left text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <span className="text-[11px] font-semibold flex items-center justify-between gap-1">
            <span>Logo / Sleeve</span>
            <span className="text-primary text-[10px] font-bold">Add →</span>
          </span>
          <span className="font-mono font-bold text-foreground">+₹70 each</span>
        </button>
      </div>
    </div>
  )
}
