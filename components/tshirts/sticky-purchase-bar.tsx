'use client'

import { useState } from 'react'
import { ShoppingBag, ChevronUp, Loader2, Save } from 'lucide-react'
import type { CanvasLayer, QuoteResult } from './types'
import { CustomTshirtThumbnail } from './custom-design-preview'

interface StickyPurchaseBarProps {
  quote: QuoteResult | null
  quoting: boolean
  adding: boolean
  outOfStock: boolean
  hasLayers: boolean
  isEditingExisting?: boolean
  onAddToCart: (mode?: 'update' | 'new') => void
  miniPreview?: {
    frontImage: string
    backImage: string
    activeSide: 'FRONT' | 'BACK'
    layers: CanvasLayer[]
    onOpenPreview: () => void
  }
}

export function StickyPurchaseBar({
  quote,
  quoting,
  adding,
  outOfStock,
  hasLayers,
  isEditingExisting = false,
  onAddToCart,
  miniPreview,
}: StickyPurchaseBarProps) {
  const [showBreakdown, setShowBreakdown] = useState(false)

  return (
    <div className="sticky bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] font-[var(--font-body)]">
      {showBreakdown && quote && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 border-b border-border/60 bg-muted/20">
          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs">
            {quote.breakdown.map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-muted-foreground">{item.label}:</span>
                <span className="font-mono font-bold text-foreground">
                  {item.amount >= 0 ? `₹${item.amount}` : `-₹${Math.abs(item.amount)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {miniPreview && (
            <CustomTshirtThumbnail
              frontImage={miniPreview.frontImage}
              backImage={miniPreview.backImage}
              preferredSide={miniPreview.activeSide}
              layers={miniPreview.layers.map((l) => ({
                label: l.title,
                side: l.side,
                placementKey: l.placementKey,
                previewUrl: l.previewUrl,
                normX: l.normX,
                normY: l.normY,
                normWidth: l.normWidth,
                normHeight: l.normHeight,
                rotationDeg: l.rotationDeg,
              }))}
              alt="Live tee preview"
              onClick={miniPreview.onOpenPreview}
              className="md:hidden w-11"
            />
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total {quote ? `(${quote.quantity}x)` : ''}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black font-mono text-primary">
                {quote ? `₹${quote.lineTotal.toLocaleString('en-IN')}` : '—'}
              </span>
              {quoting && <Loader2 size={14} className="animate-spin text-muted-foreground" />}
            </div>
          </div>

          {quote && (
            <button
              type="button"
              onClick={() => setShowBreakdown((s) => !s)}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-primary"
            >
              Details
              <ChevronUp
                size={13}
                className={`transition-transform ${showBreakdown ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!hasLayers && !outOfStock && (
            <span className="hidden sm:inline text-xs text-muted-foreground">
              Add a Front or Back design
            </span>
          )}
          {outOfStock && (
            <span className="hidden md:inline text-xs text-destructive font-semibold">
              Selected size/color unavailable
            </span>
          )}

          {isEditingExisting ? (
            <>
              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={() => onAddToCart('new')}
                className="hidden sm:inline-flex px-4 py-3 border border-border bg-card hover:border-primary text-foreground text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40"
              >
                Save as New Tee
              </button>
              <button
                type="button"
                disabled={outOfStock || adding}
                onClick={() => onAddToCart('update')}
                className="px-5 sm:px-7 py-3 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-40 transition-all cursor-pointer"
              >
                {adding ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {adding ? 'Saving...' : 'Update Cart Item'}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={() => onAddToCart('new')}
              className={`px-5 sm:px-8 py-3 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 transition-all cursor-pointer ${
                outOfStock || adding
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20'
              }`}
            >
              {adding ? <Loader2 size={15} className="animate-spin" /> : <ShoppingBag size={15} />}
              {adding ? 'Adding...' : 'Add to Cart'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
