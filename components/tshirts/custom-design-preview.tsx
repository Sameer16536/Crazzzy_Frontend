'use client'

import Link from 'next/link'
import { Eye, Palette, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

export interface PreviewLayerItem {
  label: string
  side: string
  placementKey: string
  thumbnailUrl?: string
  previewUrl?: string
  normX?: number
  normY?: number
  normWidth?: number
  normHeight?: number
  rotationDeg?: number
  physicalInches?: string
}

const FALLBACK_ZONES: Record<
  string,
  { normX: number; normY: number; normWidth: number; normHeight: number; rotationDeg: number }
> = {
  front_centre: { normX: 0.34, normY: 0.345, normWidth: 0.32, normHeight: 0.365, rotationDeg: 0 },
  back_centre: { normX: 0.34, normY: 0.315, normWidth: 0.32, normHeight: 0.385, rotationDeg: 0 },
  left_chest: { normX: 0.565, normY: 0.305, normWidth: 0.085, normHeight: 0.075, rotationDeg: 0 },
  left_sleeve: { normX: 0.77, normY: 0.345, normWidth: 0.095, normHeight: 0.085, rotationDeg: -32 },
  right_sleeve: { normX: 0.135, normY: 0.345, normWidth: 0.095, normHeight: 0.085, rotationDeg: 32 },
  back_neck: { normX: 0.44, normY: 0.21, normWidth: 0.12, normHeight: 0.05, rotationDeg: 0 },
}

export function deriveMockupPair(frontImage?: string, backImage?: string) {
  const front = frontImage || '/mockups/tshirts/oversized-black-front.png'
  const back =
    backImage ||
    (front.includes('-front.')
      ? front.replace('-front.', '-back.')
      : '/mockups/tshirts/oversized-black-back.png')
  return { front, back }
}

interface LayeredShirtViewProps {
  mockupUrl: string
  layers: PreviewLayerItem[]
  side: 'FRONT' | 'BACK'
  label?: string
  bordered?: boolean
}

function LayeredShirtView({
  mockupUrl,
  layers,
  side,
  label,
  bordered = true,
}: LayeredShirtViewProps) {
  const sideLayers = layers.filter((l) => l.side === side)
  const resolvedMockup =
    mockupUrl.startsWith('data:') || mockupUrl.startsWith('/mockups/')
      ? mockupUrl
      : resolveImageUrl(mockupUrl) || mockupUrl

  return (
    <div
      className={`relative w-full aspect-[1/0.88] bg-[#F4F3F0] overflow-hidden select-none ${
        bordered ? 'border border-border/60' : ''
      }`}
    >
      {/* Keep inner 3:4 frame centered and zoomed slightly to trim excess whitespace on all sides */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '-25.76%',
          height: '151.52%',
          transform: 'scale(1.05)',
          transformOrigin: 'center center',
        }}
      >
        <img
          src={resolvedMockup}
          alt={`${side} T-shirt preview`}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />
        {sideLayers.map((layer, idx) => {
          const rawSrc = layer.previewUrl || layer.thumbnailUrl
          const artSrc = !rawSrc
            ? ''
            : rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')
            ? rawSrc
            : resolveImageUrl(rawSrc) || rawSrc
          if (!artSrc) return null
          const fallback =
            FALLBACK_ZONES[layer.placementKey] ||
            (side === 'BACK' ? FALLBACK_ZONES.back_centre : FALLBACK_ZONES.front_centre)
          const x = layer.normX ?? fallback.normX
          const y = layer.normY ?? fallback.normY
          const w = layer.normWidth ?? fallback.normWidth
          const h = layer.normHeight ?? fallback.normHeight
          const rot = layer.rotationDeg ?? fallback.rotationDeg

          return (
            <div
              key={`${layer.placementKey}-${idx}`}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${w * 100}%`,
                height: `${h * 100}%`,
                transform: rot ? `rotate(${rot}deg)` : undefined,
                transformOrigin: 'top left',
              }}
              className="absolute flex items-center justify-center pointer-events-none"
            >
              <img
                src={artSrc}
                alt={layer.label}
                className="max-w-full max-h-full w-full h-full object-contain"
              />
            </div>
          )
        })}
      </div>
      {label && (
        <span className="absolute top-2 left-2 px-2 py-0.5 bg-neutral-900/85 text-white text-[9px] font-black uppercase tracking-widest z-10">
          {label}
        </span>
      )}
    </div>
  )
}

interface CustomTshirtThumbnailProps {
  frontImage?: string
  backImage?: string
  preferredSide?: 'FRONT' | 'BACK'
  layers?: PreviewLayerItem[]
  alt: string
  onClick?: () => void
  className?: string
}

export function CustomTshirtThumbnail({
  frontImage,
  backImage,
  preferredSide,
  layers = [],
  alt,
  onClick,
  className = 'w-20 sm:w-24',
}: CustomTshirtThumbnailProps) {
  const { front, back } = deriveMockupPair(frontImage, backImage)
  const hasFrontLayer = layers.some((l) => l.side === 'FRONT')
  const hasBackLayer = layers.some((l) => l.side === 'BACK')
  const primarySide: 'FRONT' | 'BACK' =
    preferredSide || (!hasFrontLayer && hasBackLayer ? 'BACK' : 'FRONT')
  const primaryMockup = primarySide === 'BACK' ? back : front

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Preview applied designs for ${alt}`}
      className={`group relative aspect-[1/0.88] rounded-md overflow-hidden border border-border bg-[#F4F3F0] shrink-0 text-left transition-all hover:ring-2 hover:ring-primary cursor-pointer ${className}`}
    >
      <LayeredShirtView
        mockupUrl={primaryMockup}
        layers={layers}
        side={primarySide}
        bordered={false}
      />
      <span className="hidden sm:flex absolute inset-x-0 bottom-0 bg-black/75 text-white text-[8px] font-black uppercase tracking-widest py-1 px-1.5 items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Eye size={10} /> Preview
      </span>
    </button>
  )
}

interface CustomTshirtPreviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  subtitle?: string
  frontImage?: string
  backImage?: string
  layers?: PreviewLayerItem[]
  configurationId?: string
}

export function CustomTshirtPreviewModal({
  open,
  onOpenChange,
  title,
  subtitle,
  frontImage,
  backImage,
  layers = [],
  configurationId,
}: CustomTshirtPreviewModalProps) {
  const { front, back } = deriveMockupPair(frontImage, backImage)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[calc(100%-1.5rem)] sm:max-w-3xl max-h-[85dvh] flex flex-col gap-0 p-0 overflow-hidden"
      >
        {/* Pinned Header: always visible at top on mobile Safari with clean Close button */}
        <DialogHeader className="shrink-0 flex-row items-start justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-border/60 bg-background text-left">
          <div className="min-w-0 space-y-0.5">
            <DialogTitle className="uppercase tracking-tight font-black text-sm sm:text-lg leading-tight truncate">
              {title}
            </DialogTitle>
            {subtitle && (
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close preview"
            className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded border border-border bg-card text-foreground hover:border-primary hover:text-primary transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </DialogHeader>

        {/* Scrollable Preview Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 sm:px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="max-w-[300px] sm:max-w-none w-full mx-auto">
              <LayeredShirtView mockupUrl={front} layers={layers} side="FRONT" label="Front View" />
            </div>
            <div className="max-w-[300px] sm:max-w-none w-full mx-auto">
              <LayeredShirtView mockupUrl={back} layers={layers} side="BACK" label="Back View" />
            </div>
          </div>

          {layers.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border/60">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Applied Prints ({layers.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {layers.map((layer, idx) => {
                  const thumb = layer.thumbnailUrl || layer.previewUrl
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-muted/60 border border-border text-xs"
                    >
                      {thumb && (
                        <img
                          src={resolveImageUrl(thumb) || thumb}
                          alt={layer.label}
                          className="w-6 h-6 object-contain rounded bg-background border border-border/60"
                        />
                      )}
                      <div className="leading-tight">
                        <span className="text-[9px] font-black uppercase tracking-wider text-primary mr-1.5">
                          {layer.side}
                        </span>
                        <span className="text-[11px] font-semibold text-foreground">
                          {layer.label}
                        </span>
                        {layer.physicalInches && (
                          <span className="text-[10px] text-muted-foreground ml-1">
                            ({layer.physicalInches})
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer for effortless mobile closing & Open in Studio */}
        <div
          className={`${
            configurationId ? 'flex' : 'flex sm:hidden'
          } shrink-0 items-center justify-end gap-2 px-4 sm:px-6 py-3 border-t border-border/60 bg-background`}
        >
          {configurationId && (
            <Link
              href={`/tshirts?config=${configurationId}`}
              onClick={() => onOpenChange(false)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-[11px] font-black uppercase tracking-widest hover:opacity-90 transition-opacity"
            >
              <Palette size={14} />
              Open in Studio
            </Link>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="sm:hidden inline-flex items-center justify-center px-4 py-2 border border-border bg-card text-foreground text-[11px] font-bold uppercase tracking-wider"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
