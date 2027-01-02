'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import {
  Check,
  Palette,
  Upload,
  Type,
  Sparkles,
  Grid,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
} from 'lucide-react'
import { TshirtPreviewCanvas } from './tshirt-preview-canvas'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import type {
  BuilderAddon,
  BuilderColor,
  BuilderProduct,
  BuilderSize,
  CanvasLayer,
  PrintZone,
  QuoteResult,
} from './types'
import type { AddonSlotKey } from './addon-recommendations'

interface TshirtFocusEditorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: BuilderProduct
  colors: BuilderColor[]
  sizes: BuilderSize[]
  selectedColorId: number | null
  selectedSizeId: number | null
  onSelectColor: (colorId: number) => void
  onSelectSize: (sizeId: number) => void
  activeSide: 'FRONT' | 'BACK'
  onSwitchSide: (side: 'FRONT' | 'BACK') => void
  layers: CanvasLayer[]
  activePrintZones: PrintZone[]
  selectedLayerUid: string | null
  onSelectLayer: (uid: string | null) => void
  onUpdateLayerRect: (
    uid: string,
    normX: number,
    normY: number,
    normWidth: number,
    normHeight: number
  ) => void
  onMoveLayerPlacement: (
    uid: string,
    placementKey: 'front_centre' | 'back_centre' | 'left_chest'
  ) => void
  onRemoveLayer: (uid: string) => void
  onClearSide: (side: 'FRONT' | 'BACK') => void
  onResetAll: () => void
  onOpenCustomUpload: () => void
  onOpenCustomText: () => void
  addons: BuilderAddon[]
  onToggleAddon: (addon: BuilderAddon, slotKey: AddonSlotKey) => void
  quote: QuoteResult | null
  activeMockupUrl: string | null
  preloadMockupUrls: string[]
  activeColorSlug: string
  onBrowseDesigns: () => void
}

type EditorToolTab = 'none' | 'color' | 'addons'

export function TshirtFocusEditorModal({
  open,
  onOpenChange,
  product,
  colors,
  sizes,
  selectedColorId,
  selectedSizeId,
  onSelectColor,
  onSelectSize,
  activeSide,
  onSwitchSide,
  layers,
  activePrintZones,
  selectedLayerUid,
  onSelectLayer,
  onUpdateLayerRect,
  onMoveLayerPlacement,
  onRemoveLayer,
  onClearSide,
  onResetAll,
  onOpenCustomUpload,
  onOpenCustomText,
  addons,
  onToggleAddon,
  quote,
  activeMockupUrl,
  preloadMockupUrls,
  activeColorSlug,
  onBrowseDesigns,
}: TshirtFocusEditorModalProps) {
  const [zoom, setZoom] = useState(1)
  const [toolTab, setToolTab] = useState<EditorToolTab>('none')
  const [addonSlot, setAddonSlot] = useState<AddonSlotKey>('left_chest')

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onOpenChange])

  if (!open) return null

  const availableColorIds = new Set(
    product.variants.filter((v) => v.isActive && v.stock > 0).map((v) => v.colorId)
  )
  const availableColors = colors.filter((c) => availableColorIds.has(c.id))
  const availableSizeIds = new Set(
    product.variants.filter((v) => v.isActive).map((v) => v.sizeId)
  )
  const availableSizes = sizes.filter((s) => availableSizeIds.has(s.id))
  const activeColor = colors.find((c) => c.id === selectedColorId)
  const activeSize = sizes.find((s) => s.id === selectedSizeId)

  const handleZoomOut = () => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))
  const handleZoomIn = () => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))

  return (
    <div
      className="fixed inset-0 z-40 bg-background flex flex-col font-[var(--font-body)]"
      role="dialog"
      aria-modal="true"
      aria-label="Zoom & Edit Custom T-Shirt Studio"
    >
      {/* Top Bar */}
      <header className="shrink-0 h-14 px-3 sm:px-6 border-b border-border bg-card flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Exit focus editor"
            className="p-1.5 border border-border bg-background hover:border-primary text-muted-foreground hover:text-foreground shrink-0"
          >
            <X size={16} />
          </button>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black uppercase tracking-tight text-foreground truncate">
              {product.title}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary truncate">
              {activeColor?.name || 'Color'} · Size {activeSize?.name || ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {quote && (
            <span className="font-mono font-black text-sm sm:text-base text-primary">
              ₹{quote.lineTotal.toLocaleString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-3.5 sm:px-5 py-2 bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            <Check size={14} />
            Done
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Vistaprint-style Tool Rail (Top strip on mobile, left rail on desktop) */}
        <nav className="shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-card px-2 py-2 lg:w-20 flex lg:flex-col items-center justify-around lg:justify-start gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setToolTab((t) => (t === 'color' ? 'none' : 'color'))}
            className={`px-2.5 py-2 lg:w-full flex flex-col items-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 ${
              toolTab === 'color'
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground'
            }`}
          >
            <Palette size={16} />
            <span>Garment</span>
          </button>

          {product.config.customUploadEnabled && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="px-2.5 py-2 lg:w-full flex flex-col items-center gap-1 border border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0"
            >
              <Upload size={16} />
              <span>Upload</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCustomText}
            className="px-2.5 py-2 lg:w-full flex flex-col items-center gap-1 border border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0"
          >
            <Type size={16} />
            <span>Text / #</span>
          </button>

          {product.config.addonsEnabled && addons.length > 0 && (
            <button
              type="button"
              onClick={() => setToolTab((t) => (t === 'addons' ? 'none' : 'addons'))}
              className={`px-2.5 py-2 lg:w-full flex flex-col items-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 ${
                toolTab === 'addons'
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sparkles size={16} />
              <span>Logos</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBrowseDesigns}
            className="px-2.5 py-2 lg:w-full flex flex-col items-center gap-1 border border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0"
          >
            <Grid size={16} />
            <span>Designs</span>
          </button>
        </nav>

        {/* Contextual Slide Drawer inside Editor (Garment Color/Size OR Logos & Sleeves) */}
        {toolTab !== 'none' && (
          <aside className="shrink-0 lg:w-72 border-b lg:border-b-0 lg:border-r border-border bg-background/95 p-4 space-y-4 overflow-y-auto max-h-[38dvh] lg:max-h-none">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                {toolTab === 'color' ? 'Garment Color & Size' : 'Chest Logos & Sleeves'}
              </h3>
              <button
                type="button"
                onClick={() => setToolTab('none')}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                <X size={14} />
              </button>
            </div>

            {toolTab === 'color' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Color: {activeColor?.name}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {availableColors.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        title={c.name}
                        onClick={() => onSelectColor(c.id)}
                        style={{ backgroundColor: c.hexCode }}
                        className={`w-8 h-8 rounded-full border transition-transform ${
                          c.id === selectedColorId
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 border-primary'
                            : 'border-black/25 dark:border-white/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Size (Updates Print Bounds)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {availableSizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectSize(s.id)}
                        className={`py-1.5 border text-xs font-bold ${
                          s.id === selectedSizeId
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-card text-foreground'
                        }`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {toolTab === 'addons' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddonSlot('left_chest')}
                    className={`py-1.5 border text-[10px] font-bold uppercase ${
                      addonSlot === 'left_chest'
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    Left Chest
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddonSlot('both_sleeves')}
                    className={`py-1.5 border text-[10px] font-bold uppercase ${
                      addonSlot === 'both_sleeves'
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    Both Sleeves
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {addons.map((addon) => {
                    const applied = layers.some(
                      (l) =>
                        l.layerType === 'ADDON' &&
                        l.addonId === addon.id &&
                        (addonSlot === 'both_sleeves'
                          ? l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve'
                          : l.placementKey === 'left_chest')
                    )
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => onToggleAddon(addon, addonSlot)}
                        className={`p-2 border text-left space-y-1.5 transition-all ${
                          applied
                            ? 'border-primary bg-primary/10'
                            : 'border-border bg-card hover:border-primary/50'
                        }`}
                      >
                        <div className="relative aspect-square bg-[#151515] overflow-hidden">
                          {addon.previewUrl && (
                            <Image
                              src={resolveImageUrl(addon.previewUrl)}
                              alt={addon.name}
                              fill
                              className="object-contain p-1.5"
                            />
                          )}
                        </div>
                        <p className="text-[11px] font-semibold truncate">{addon.name}</p>
                        <p className="text-[10px] font-mono font-bold text-primary">
                          {applied ? 'Applied ✓' : `+₹${addon.price}`}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </aside>
        )}

        {/* Center Hero Zoomable Canvas & Resize Controls */}
        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-muted/15">
          <div className="max-w-[520px] mx-auto space-y-3 pb-10">
            {/* Vistaprint-style Zoom Bar (- | 100% | + | Reset Zoom) */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border border-border bg-card">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Canvas Zoom
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={zoom <= 1}
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="p-1 border border-border hover:border-primary disabled:opacity-35 bg-background"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="font-mono text-xs font-bold w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  disabled={zoom >= 2}
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="p-1 border border-border hover:border-primary disabled:opacity-35 bg-background"
                >
                  <ZoomIn size={13} />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="ml-1 px-2 py-0.5 border border-border hover:border-primary text-[10px] font-bold uppercase inline-flex items-center gap-1 bg-background"
                  >
                    <RotateCcw size={10} />
                    Fit
                  </button>
                )}
              </div>
            </div>

            <TshirtPreviewCanvas
              mockupUrl={activeMockupUrl}
              preloadUrls={preloadMockupUrls}
              colorSlug={activeColorSlug}
              activeSide={activeSide}
              onSwitchSide={onSwitchSide}
              layers={layers}
              activePrintZones={activePrintZones}
              selectedLayerUid={selectedLayerUid}
              onSelectLayer={onSelectLayer}
              onUpdateLayerRect={onUpdateLayerRect}
              onMoveLayerPlacement={onMoveLayerPlacement}
              onRemoveLayer={onRemoveLayer}
              onClearSide={onClearSide}
              onResetAll={onResetAll}
              onOpenCustomUpload={onOpenCustomUpload}
              onOpenCustomText={onOpenCustomText}
              canvasZoom={zoom}
              showResizeControls={true}
              showActionStrip={false}
              stageMaxWidthClass="max-w-[500px]"
              customUploadEnabled={Boolean(product.config.customUploadEnabled)}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
