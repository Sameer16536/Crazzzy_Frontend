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
  onSelectColor: (colorId: number) => void
  onSelectSize: (sizeId: number) => void
  onChangeQuantity: (qty: number) => void
}

export function VariantSelector({
  colors,
  sizes,
  variants,
  sizeChartData,
  selectedColorId,
  selectedSizeId,
  quantity,
  onSelectColor,
  onSelectSize,
  onChangeQuantity,
}: VariantSelectorProps) {
  const [sizeChartOpen, setSizeChartOpen] = useState(false)

  const selectedColor = colors.find((c) => c.id === selectedColorId)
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
    <div className="bg-card border border-border/70 p-6 space-y-7">
      {/* Colors */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
            Garment Color
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-foreground">
            {selectedColor?.name || 'Select'}
          </span>
        </div>
        <div className="flex flex-wrap gap-3">
          {colors.map((color) => {
            const isSelected = color.id === selectedColorId
            const hasStock = variants.some(
              (v) => v.colorId === color.id && v.isActive && v.stock > 0
            )
            const isLight =
              color.hexCode.toLowerCase() === '#f5f5f5' ||
              color.hexCode.toLowerCase() === '#ffffff' ||
              color.hexCode.toLowerCase() === '#d8d8d0'
            return (
              <button
                key={color.id}
                type="button"
                title={color.name}
                disabled={!hasStock}
                onClick={() => onSelectColor(color.id)}
                className={`relative w-10 h-10 rounded-full border transition-all flex items-center justify-center ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-background scale-105'
                    : 'border-border hover:scale-105'
                } ${!hasStock ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                style={{ backgroundColor: color.hexCode }}
                aria-label={color.name}
              >
                {isSelected && (
                  <Check size={15} className={isLight ? 'text-black' : 'text-white'} />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Sizes + Size Chart */}
      <div className="space-y-3 pt-5 border-t border-border/60">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
            Size
          </span>
          <Dialog open={sizeChartOpen} onOpenChange={setSizeChartOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-[10px] font-bold text-primary hover:underline uppercase tracking-[0.15em]"
              >
                <Ruler size={13} />
                Size Chart
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle className="uppercase tracking-wider text-base font-black">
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
                      <tr className="border-b border-border text-left text-muted-foreground uppercase text-[10px]">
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
                      <tr className="border-b border-border text-left text-muted-foreground uppercase text-[10px]">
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
            return (
              <button
                key={size.id}
                type="button"
                disabled={!inStock}
                onClick={() => onSelectSize(size.id)}
                className={`min-h-[42px] px-2 py-2 border text-xs font-bold uppercase tracking-wider transition-all ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : inStock
                    ? 'border-border bg-background hover:border-primary/60 text-foreground'
                    : 'border-border/40 bg-muted/30 text-muted-foreground/40 line-through cursor-not-allowed'
                }`}
              >
                {size.name}
              </button>
            )
          })}
        </div>
      </div>

      {/* Quantity */}
      <div className="space-y-3 pt-5 border-t border-border/60">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
            Quantity
          </span>
          {activeVariant ? (
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
              {activeVariant.stock > 0 ? 'In Stock' : 'Out of Stock'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] text-destructive font-semibold">
              <AlertCircle size={12} /> Unavailable
            </span>
          )}
        </div>

        <div className="inline-flex items-center border border-border bg-background">
          <button
            type="button"
            onClick={() => onChangeQuantity(Math.max(1, quantity - 1))}
            className="w-11 h-11 flex items-center justify-center text-foreground hover:text-primary disabled:opacity-40"
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
          >
            <Minus size={14} />
          </button>
          <span className="w-12 text-center text-sm font-black tabular-nums">{quantity}</span>
          <button
            type="button"
            onClick={() =>
              onChangeQuantity(Math.min(activeVariant?.stock || 10, quantity + 1))
            }
            className="w-11 h-11 flex items-center justify-center text-foreground hover:text-primary disabled:opacity-40"
            disabled={!activeVariant || quantity >= activeVariant.stock}
            aria-label="Increase quantity"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Clear Pricing Summary */}
      <div className="pt-5 border-t border-border/60 space-y-1.5 text-[11px] text-muted-foreground">
        <div className="flex justify-between">
          <span>One-Side Print (Front or Back)</span>
          <span className="font-mono font-bold text-foreground">₹899</span>
        </div>
        <div className="flex justify-between">
          <span>Two-Side Print (Front + Back)</span>
          <span className="font-mono font-bold text-foreground">₹999</span>
        </div>
        <div className="flex justify-between">
          <span>Chest Logo / Sleeve Add-on</span>
          <span className="font-mono font-bold text-primary">+₹70</span>
        </div>
      </div>
    </div>
  )
}
