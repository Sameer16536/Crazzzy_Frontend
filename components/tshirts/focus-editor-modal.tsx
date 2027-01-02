'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Check,
  Palette,
  Upload,
  Type,
  Sparkles,
  Grid,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ShoppingBag,
  PlusCircle,
  Loader2,
  Search,
  X,
  Eye,
} from 'lucide-react'
import { TshirtPreviewCanvas, ActiveLayerInspector } from './tshirt-preview-canvas'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import type {
  BuilderAddon,
  BuilderColor,
  BuilderDesign,
  BuilderProduct,
  BuilderSize,
  CanvasLayer,
  DesignCategoryNode,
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
  // Inline Designs drawer props
  categoryTree: DesignCategoryNode[]
  designs: BuilderDesign[]
  loadingDesigns: boolean
  selectedCategorySlug: string | null
  onSelectCategory: (slug: string | null) => void
  searchQuery: string
  onSearchChange: (q: string) => void
  appliedDesignIds: Set<number>
  onSelectDesign: (design: BuilderDesign) => void
  // Quote & Save/Checkout props
  quote: QuoteResult | null
  addingToCart: boolean
  hasMainDesign: boolean
  outOfStock: boolean
  isEditingExisting: boolean
  disclaimerAccepted: boolean
  onChangeDisclaimer: (v: boolean) => void
  onSaveToCart: (mode?: 'update' | 'new') => Promise<boolean>
  onCreateAnother: () => void
  onOpenPreviewModal?: () => void
  activeMockupUrl: string | null
  preloadMockupUrls: string[]
  activeColorSlug: string
}

type EditorToolTab = 'none' | 'designs' | 'color' | 'addons'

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
  categoryTree,
  designs,
  loadingDesigns,
  selectedCategorySlug,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  appliedDesignIds,
  onSelectDesign,
  quote,
  addingToCart,
  hasMainDesign,
  outOfStock,
  isEditingExisting,
  disclaimerAccepted,
  onChangeDisclaimer,
  onSaveToCart,
  onCreateAnother,
  onOpenPreviewModal,
  activeMockupUrl,
  preloadMockupUrls,
  activeColorSlug,
}: TshirtFocusEditorModalProps) {
  const router = useRouter()
  const [zoom, setZoom] = useState(1)
  const [toolTab, setToolTab] = useState<EditorToolTab>('none')
  const [addonSlot, setAddonSlot] = useState<AddonSlotKey>('left_chest')
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (!open) return
    setSavedNotice(false)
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
  const sideLayers = layers.filter((l) => l.side === activeSide)
  const hasCustomUpload = layers.some((l) => l.layerType === 'CUSTOM_UPLOAD')

  const handleZoomOut = () => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))
  const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))

  const handleSaveAndContinue = async (goCheckout: boolean) => {
    const ok = await onSaveToCart(isEditingExisting ? 'update' : 'new')
    if (!ok) return
    setSavedNotice(true)
    if (goCheckout) {
      onOpenChange(false)
      router.push('/cart')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-background flex flex-col font-[var(--font-body)]"
      role="dialog"
      aria-modal="true"
      aria-label="Zoom & Edit Custom T-Shirt Studio"
    >
      {/* Top Studio Header — always visible above website navbar (z-[60]) */}
      <header className="shrink-0 h-14 px-3 sm:px-5 border-b border-border bg-card flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-2.5 py-1.5 border border-border bg-background hover:border-primary text-foreground text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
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

        <div className="flex items-center gap-2 shrink-0">
          {onOpenPreviewModal && (
            <button
              type="button"
              onClick={onOpenPreviewModal}
              className="px-2.5 sm:px-3.5 py-1.5 border border-primary/50 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye size={13} />
              <span>Preview</span>
            </button>
          )}
          {quote && (
            <span className="font-mono font-black text-sm sm:text-base text-primary">
              ₹{quote.lineTotal.toLocaleString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-3 sm:px-4 py-1.5 border border-border bg-background hover:border-primary text-foreground text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Done
          </button>
        </div>
      </header>

      {/* Main Workspace: Left Rail | Optional Drawer | Hero Zoom Canvas | Right Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Tool Rail */}
        <nav className="shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-card px-2 py-1.5 lg:py-3 lg:w-20 flex lg:flex-col items-center justify-around lg:justify-start gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setToolTab((t) => (t === 'designs' ? 'none' : 'designs'))}
            className={`px-2.5 py-1.5 lg:py-2.5 lg:w-full flex flex-col items-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 cursor-pointer ${
              toolTab === 'designs'
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground'
            }`}
          >
            <Grid size={15} />
            <span>Designs</span>
          </button>

          {product.config.customUploadEnabled && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="px-2.5 py-1.5 lg:py-2.5 lg:w-full flex flex-col items-center gap-1 border border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
            >
              <Upload size={15} />
              <span>Upload</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCustomText}
            className="px-2.5 py-1.5 lg:py-2.5 lg:w-full flex flex-col items-center gap-1 border border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 cursor-pointer"
          >
            <Type size={15} />
            <span>Text / #</span>
          </button>

          {product.config.addonsEnabled && addons.length > 0 && (
            <button
              type="button"
              onClick={() => setToolTab((t) => (t === 'addons' ? 'none' : 'addons'))}
              className={`px-2.5 py-1.5 lg:py-2.5 lg:w-full flex flex-col items-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 cursor-pointer ${
                toolTab === 'addons'
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sparkles size={15} />
              <span>Logos</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setToolTab((t) => (t === 'color' ? 'none' : 'color'))}
            className={`px-2.5 py-1.5 lg:py-2.5 lg:w-full flex flex-col items-center gap-1 border text-[10px] font-bold uppercase tracking-wider transition-colors shrink-0 cursor-pointer ${
              toolTab === 'color'
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-transparent hover:bg-muted/40 text-muted-foreground hover:text-foreground'
            }`}
          >
            <Palette size={15} />
            <span>Color</span>
          </button>
        </nav>

        {/* Inline Slide Drawer (Designs / Logos & Sleeves / Garment Color & Size) */}
        {toolTab !== 'none' && (
          <aside className="shrink-0 lg:w-76 border-b lg:border-b-0 lg:border-r border-border bg-background/95 p-3 sm:p-4 space-y-3 overflow-y-auto max-h-[30dvh] lg:max-h-none">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                {toolTab === 'designs'
                  ? `Designs (${activeSide})`
                  : toolTab === 'color'
                  ? 'Color & Size'
                  : 'Logos & Sleeves'}
              </h3>
              <button
                type="button"
                onClick={() => setToolTab('none')}
                className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Close drawer"
              >
                <X size={14} />
              </button>
            </div>

            {toolTab === 'designs' && (
              <div className="space-y-2.5">
                <div className="relative">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search graphics..."
                    className="w-full pl-8 pr-3 py-1.5 bg-card border border-border text-xs focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(null)}
                    className={`px-2 py-1 text-[10px] font-bold uppercase border shrink-0 ${
                      !selectedCategorySlug
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    All
                  </button>
                  {categoryTree.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className={`px-2 py-1 text-[10px] font-bold uppercase border shrink-0 ${
                        selectedCategorySlug === cat.slug
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-muted-foreground'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>

                {loadingDesigns ? (
                  <div className="py-6 flex justify-center">
                    <Loader2 size={18} className="animate-spin text-primary" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 sm:gap-2">
                    {designs.map((d) => {
                      const applied = appliedDesignIds.has(d.id)
                      const thumb = resolveImageUrl(d.thumbnailUrl || d.previewUrl)
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onSelectDesign(d)}
                          className={`p-1.5 border text-left transition-all cursor-pointer ${
                            applied
                              ? 'border-primary bg-primary/15'
                              : 'border-border bg-card hover:border-primary/60'
                          }`}
                        >
                          <div className="relative h-14 sm:h-16 lg:h-24 w-full bg-[#151515] overflow-hidden">
                            <Image
                              src={thumb}
                              alt={d.title}
                              fill
                              sizes="120px"
                              className="object-contain p-1"
                            />
                          </div>
                          <p className="text-[10px] font-semibold truncate mt-1">
                            {applied ? '✓ Applied' : 'Apply'}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {toolTab === 'color' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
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
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border transition-transform cursor-pointer ${
                          c.id === selectedColorId
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 border-primary'
                            : 'border-black/25 dark:border-white/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Size (Updates Max Print Zone)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {availableSizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onSelectSize(s.id)}
                        className={`py-1.5 border text-xs font-bold cursor-pointer ${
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
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddonSlot('left_chest')}
                    className={`py-1.5 border text-[10px] font-bold uppercase cursor-pointer ${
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
                    className={`py-1.5 border text-[10px] font-bold uppercase cursor-pointer ${
                      addonSlot === 'both_sleeves'
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground'
                    }`}
                  >
                    Both Sleeves
                  </button>
                </div>

                {/* Compact cards on mobile (3–4 cols, small height) so canvas stays unobstructed */}
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 sm:gap-2">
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
                        className={`p-1.5 border text-left space-y-1 transition-all cursor-pointer ${
                          applied
                            ? 'border-primary bg-primary/10'
                            : 'border-border bg-card hover:border-primary/50'
                        }`}
                      >
                        <div className="relative h-12 sm:h-14 lg:h-20 w-full bg-[#151515] overflow-hidden">
                          {addon.previewUrl && (
                            <Image
                              src={resolveImageUrl(addon.previewUrl)}
                              alt={addon.name}
                              fill
                              sizes="100px"
                              className="object-contain p-1"
                            />
                          )}
                        </div>
                        <p className="text-[10px] font-semibold truncate">{addon.name}</p>
                        <p className="text-[9px] font-mono font-bold text-primary">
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

        {/* Center Hero Canvas Stage — scales to fill available workspace without empty gaps */}
        <main className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-4 bg-muted/15 flex flex-col items-center justify-start lg:justify-center">
          <div className="w-full max-w-[540px] lg:max-w-[min(900px,calc((100dvh-12.5rem)/0.88))] space-y-2">
            {/* Compact Zoom Control Pill Bar */}
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border border-border bg-card">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Scroll / Pinch to Zoom
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={zoom <= 1}
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="p-1 border border-border hover:border-primary disabled:opacity-35 bg-background cursor-pointer"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="font-mono text-xs font-bold w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  disabled={zoom >= 2.5}
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="p-1 border border-border hover:border-primary disabled:opacity-35 bg-background cursor-pointer"
                >
                  <ZoomIn size={13} />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    className="ml-1 px-2 py-0.5 border border-border hover:border-primary text-[10px] font-bold uppercase inline-flex items-center gap-1 bg-background cursor-pointer"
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
              onZoomChange={setZoom}
              enablePanZoom={true}
              showResizeControls={false}
              showActionStrip={false}
              stageMaxWidthClass="max-w-none"
              maxStageWidth={900}
              customUploadEnabled={Boolean(product.config.customUploadEnabled)}
            />

            {/* Mobile Inspector + Custom Notice (< lg) */}
            <div className="lg:hidden space-y-2.5 pb-6">
              <ActiveLayerInspector
                sideLayers={sideLayers}
                activePrintZones={activePrintZones}
                selectedLayerUid={selectedLayerUid}
                onSelectLayer={onSelectLayer}
                onUpdateLayerRect={onUpdateLayerRect}
                onMoveLayerPlacement={onMoveLayerPlacement}
                onRemoveLayer={onRemoveLayer}
              />
              {hasCustomUpload && !disclaimerAccepted && (
                <label className="p-3 border border-primary/40 bg-primary/5 flex items-start gap-2 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={disclaimerAccepted}
                    onChange={(e) => onChangeDisclaimer(e.target.checked)}
                    className="mt-0.5 accent-primary"
                  />
                  <span>Accept custom artwork print conditions before checkout.</span>
                </label>
              )}
            </div>
          </div>
        </main>

        {/* Right Inspector & Checkout Column (Desktop lg+) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-80 shrink-0 border-l border-border bg-card p-4 gap-4 overflow-y-auto">
          <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
            Customize &amp; Print Size
          </h3>

          <ActiveLayerInspector
            sideLayers={sideLayers}
            activePrintZones={activePrintZones}
            selectedLayerUid={selectedLayerUid}
            onSelectLayer={onSelectLayer}
            onUpdateLayerRect={onUpdateLayerRect}
            onMoveLayerPlacement={onMoveLayerPlacement}
            onRemoveLayer={onRemoveLayer}
          />

          {hasCustomUpload && !disclaimerAccepted && (
            <label className="p-3 border border-primary/40 bg-primary/5 flex items-start gap-2 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={(e) => onChangeDisclaimer(e.target.checked)}
                className="mt-0.5 accent-primary"
              />
              <span>Accept custom artwork print conditions before checkout.</span>
            </label>
          )}

          <div className="mt-auto pt-4 border-t border-border space-y-2">
            {quote && (
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground uppercase font-bold">Total</span>
                <span className="text-xl font-black font-mono text-primary">
                  ₹{quote.lineTotal.toLocaleString('en-IN')}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={!hasMainDesign || outOfStock || addingToCart}
              onClick={() => handleSaveAndContinue(false)}
              className="w-full py-2.5 bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider disabled:opacity-40 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {addingToCart ? <Loader2 size={14} className="animate-spin" /> : <ShoppingBag size={14} />}
              {isEditingExisting ? 'Update Cart Item' : 'Save to Cart'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!hasMainDesign || outOfStock || addingToCart}
                onClick={() => handleSaveAndContinue(true)}
                className="py-2 border border-primary text-primary hover:bg-primary/10 text-[11px] font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
              >
                Checkout →
              </button>
              <button
                type="button"
                onClick={() => {
                  onCreateAnother()
                  setSavedNotice(false)
                }}
                className="py-2 border border-border hover:border-primary text-foreground text-[11px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <PlusCircle size={12} />
                New Tee
              </button>
            </div>

            {savedNotice && (
              <p className="text-[11px] text-primary font-semibold text-center">
                Saved to Cart! Checkout or start a New Tee above.
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Save & Checkout Strip (< lg) */}
      <footer className="lg:hidden shrink-0 px-3 py-2.5 border-t border-border bg-card flex items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={() => {
            onCreateAnother()
            setSavedNotice(false)
          }}
          className="px-2.5 py-2 border border-border bg-background text-[11px] font-bold uppercase inline-flex items-center gap-1 shrink-0"
        >
          <PlusCircle size={12} />
          New
        </button>

        <div className="flex items-center gap-1.5 flex-1 justify-end">
          <button
            type="button"
            disabled={!hasMainDesign || outOfStock || addingToCart}
            onClick={() => handleSaveAndContinue(false)}
            className="px-3 py-2 border border-primary text-primary text-[11px] font-bold uppercase disabled:opacity-40 shrink-0"
          >
            {isEditingExisting ? 'Update' : 'Save'}
          </button>
          <button
            type="button"
            disabled={!hasMainDesign || outOfStock || addingToCart}
            onClick={() => handleSaveAndContinue(true)}
            className="px-3.5 py-2 bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-wider disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
          >
            {addingToCart ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            Checkout
          </button>
        </div>
      </footer>
    </div>
  )
}
