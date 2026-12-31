'use client'

import { useState } from 'react'
import { ShoppingBag, ChevronUp, Loader2 } from 'lucide-react'
import type { QuoteResult } from './types'

interface StickyPurchaseBarProps {
  quote: QuoteResult | null
  quoting: boolean
  adding: boolean
  disabled: boolean
  disabledReason?: string
  onAddToCart: () => void
}

export function StickyPurchaseBar({
  quote,
  quoting,
  adding,
  disabled,
  disabledReason,
  onAddToCart,
}: StickyPurchaseBarProps) {
  const [showBreakdown, setShowBreakdown] = useState(false)

  return (
    <div className="sticky bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-md">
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Total Price {quote ? `(${quote.quantity}x)` : ''}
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
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-primary uppercase tracking-wider"
            >
              Breakdown
              <ChevronUp
                size={13}
                className={`transition-transform ${showBreakdown ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {disabledReason && (
            <span className="hidden md:inline text-xs text-amber-500 font-semibold">
              {disabledReason}
            </span>
          )}
          <button
            type="button"
            disabled={disabled || adding}
            onClick={onAddToCart}
            className="px-6 sm:px-8 py-3.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase tracking-widest text-xs inline-flex items-center gap-2 disabled:opacity-40 transition-all shadow-lg shadow-primary/15"
          >
            {adding ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <ShoppingBag size={16} />
            )}
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  )
}
