'use client'

import { useEffect, useRef, useState } from 'react'
import Konva from 'konva'
import { RotateCcw, Upload, X, Sparkles, Maximize2, Loader2 } from 'lucide-react'
import type { CanvasLayer, PrintZone } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { CustomTshirtThumbnail } from './custom-design-preview'

interface TshirtPreviewCanvasProps {
  mockupUrl: string | null
  preloadUrls?: string[]
  colorSlug?: string
  activeSide: 'FRONT' | 'BACK'
  onSwitchSide: (side: 'FRONT' | 'BACK') => void
  layers: CanvasLayer[]
  activePrintZones: PrintZone[]
  onRemoveLayer: (uid: string) => void
  onClearSide: (side: 'FRONT' | 'BACK') => void
  onResetAll: () => void
  onOpenCustomUpload?: () => void
  onJumpToAddons?: () => void
  customUploadEnabled: boolean
}

const ASPECT_RATIO = 3 / 4 // logical basis for 720x960 flat-lay studio mockups
const STAGE_VISIBLE_RATIO = 0.88 // trims excess top/bottom whitespace cleanly
const STAGE_CROP_ZOOM = 1.05 // evenly trims side whitespace while preserving full sleeve bounds

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    if (src.startsWith('http://') || src.startsWith('https://')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

export function TshirtPreviewCanvas({
  mockupUrl,
  preloadUrls = [],
  colorSlug = 'black',
  activeSide,
  onSwitchSide,
  layers,
  activePrintZones,
  onRemoveLayer,
  onClearSide,
  onResetAll,
  onOpenCustomUpload,
  onJumpToAddons,
  customUploadEnabled,
}: TshirtPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const lastShirtImgRef = useRef<HTMLImageElement | null>(null)
  const [stageSize, setStageSize] = useState({ width: 380, height: Math.round(380 * STAGE_VISIBLE_RATIO) })
  const [loadedTick, setLoadedTick] = useState(0)
  const [isLoadingShirt, setIsLoadingShirt] = useState(false)
  const [showGuide, setShowGuide] = useState(true)

  const resolvedShirtSrc =
    mockupUrl && !mockupUrl.includes('images.unsplash.com')
      ? mockupUrl.startsWith('/mockups/')
        ? mockupUrl
        : resolveImageUrl(mockupUrl)
      : `/mockups/tshirts/oversized-${colorSlug}-${activeSide.toLowerCase()}.png`

  const sideLayers = layers.filter((l) => l.side === activeSide)
  const frontMainLayer = layers.find((l) => l.side === 'FRONT' && l.layerType !== 'ADDON')
  const backMainLayer = layers.find((l) => l.side === 'BACK' && l.layerType !== 'ADDON')
  const activeMainUid = (activeSide === 'BACK' ? backMainLayer : frontMainLayer)?.uid || null

  // Show dashed print-area guide briefly on side switch / apply, then auto-hide after 5s
  useEffect(() => {
    setShowGuide(true)
    if (!activeMainUid) return
    const timer = setTimeout(() => setShowGuide(false), 5000)
    return () => clearTimeout(timer)
  }, [activeMainUid, activeSide])

  const mainZone = activePrintZones.find(
    (z) => z.placementKey === (activeSide === 'BACK' ? 'back_centre' : 'front_centre')
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const w = Math.max(220, Math.min(460, el.clientWidth))
      const h = Math.round(w * STAGE_VISIBLE_RATIO)
      setStageSize({ width: w, height: h })
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Preload active product color mockups cleanly in background so switching swatches is instant
  useEffect(() => {
    if (!preloadUrls.length) return
    let cancelled = false
    const timer = setTimeout(() => {
      preloadUrls.forEach((raw) => {
        const url = raw.startsWith('/mockups/') ? raw : resolveImageUrl(raw)
        if (!url || imageCacheRef.current.has(url)) return
        loadHtmlImage(url)
          .then((img) => {
            if (!cancelled) imageCacheRef.current.set(url, img)
          })
          .catch(() => {})
      })
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [preloadUrls])

  useEffect(() => {
    const urls = new Set<string>([resolvedShirtSrc])
    for (const l of sideLayers) {
      if (l.previewUrl) urls.add(resolveImageUrl(l.previewUrl))
    }

    setIsLoadingShirt(!imageCacheRef.current.has(resolvedShirtSrc))

    let cancelled = false
    urls.forEach((url) => {
      if (imageCacheRef.current.has(url)) return
      loadHtmlImage(url)
        .then((img) => {
          if (!cancelled) {
            imageCacheRef.current.set(url, img)
            if (url === resolvedShirtSrc) {
              lastShirtImgRef.current = img
              setIsLoadingShirt(false)
            }
            setLoadedTick((t) => t + 1)
          }
        })
        .catch(() => {
          const fallbackImg = new window.Image()
          fallbackImg.onload = () => {
            if (!cancelled) {
              imageCacheRef.current.set(url, fallbackImg)
              if (url === resolvedShirtSrc) {
                lastShirtImgRef.current = fallbackImg
                setIsLoadingShirt(false)
              }
              setLoadedTick((t) => t + 1)
            }
          }
          fallbackImg.src = url
        })
    })
    return () => {
      cancelled = true
    }
  }, [resolvedShirtSrc, sideLayers])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    if (!stageRef.current) {
      stageRef.current = new Konva.Stage({
        container,
        width: stageSize.width,
        height: stageSize.height,
      })
    } else {
      stageRef.current.width(stageSize.width)
      stageRef.current.height(stageSize.height)
    }

    const stage = stageRef.current
    stage.destroyChildren()
    const { width: W, height: H } = stageSize
    const logicalH = Math.round(W / ASPECT_RATIO)

    // Layer 1: Background fill + evenly cropped Flat-Lay Studio Garment Photo (zero blank flash on color change)
    const bgLayer = new Konva.Layer({ listening: false })
    bgLayer.add(new Konva.Rect({ x: 0, y: 0, width: W, height: H, fill: '#f3f2ef' }))
    stage.add(bgLayer)

    const sharedTransform = {
      listening: false,
      x: W / 2,
      y: H / 2,
      offsetX: W / 2,
      offsetY: logicalH / 2,
      scaleX: STAGE_CROP_ZOOM,
      scaleY: STAGE_CROP_ZOOM,
    }

    const baseLayer = new Konva.Layer(sharedTransform)

    const exactShirt = imageCacheRef.current.get(resolvedShirtSrc)
    if (exactShirt) {
      lastShirtImgRef.current = exactShirt
    }
    const shirtImg = exactShirt || lastShirtImgRef.current
    if (shirtImg) {
      const scale = Math.min(W / shirtImg.width, logicalH / shirtImg.height)
      const drawW = shirtImg.width * scale
      const drawH = shirtImg.height * scale
      baseLayer.add(
        new Konva.Image({
          image: shirtImg,
          x: (W - drawW) / 2,
          y: (logicalH - drawH) / 2,
          width: drawW,
          height: drawH,
          opacity: exactShirt ? 1 : 0.72,
        })
      )
    }

    if (mainZone && showGuide) {
      baseLayer.add(
        new Konva.Rect({
          x: mainZone.normX * W,
          y: mainZone.normY * logicalH,
          width: mainZone.normWidth * W,
          height: mainZone.normHeight * logicalH,
          stroke: 'rgba(212, 175, 55, 0.45)',
          strokeWidth: 1,
          dash: [5, 4],
          cornerRadius: 2,
        })
      )
    }
    stage.add(baseLayer)

    // Layer 2: Fixed, proportional artwork layers synced to logical 3:4 mockup bounds
    const artLayer = new Konva.Layer(sharedTransform)
    const priority: Record<CanvasLayer['layerType'], number> = {
      DESIGN: 1,
      CUSTOM_UPLOAD: 2,
      ADDON: 3,
    }
    const ordered = [...sideLayers].sort((a, b) => priority[a.layerType] - priority[b.layerType])

    for (const layer of ordered) {
      const url = layer.previewUrl ? resolveImageUrl(layer.previewUrl) : null
      const imgEl = url ? imageCacheRef.current.get(url) : null
      const boxX = layer.normX * W
      const boxY = layer.normY * logicalH
      const boxW = layer.normWidth * W
      const boxH = layer.normHeight * logicalH

      if (!imgEl) {
        if (layer.layerType === 'ADDON') {
          const group = new Konva.Group({
            x: boxX + boxW / 2,
            y: boxY + boxH / 2,
            offsetX: boxW / 2,
            offsetY: boxH / 2,
            rotation: layer.rotationDeg || 0,
          })
          group.add(
            new Konva.Rect({
              width: boxW,
              height: boxH,
              fill: 'rgba(212, 175, 55, 0.85)',
              cornerRadius: 3,
            })
          )
          group.add(
            new Konva.Text({
              width: boxW,
              height: boxH,
              text: layer.placementKey.includes('sleeve') ? 'SLEEVE' : 'LOGO',
              fontSize: 9,
              fontStyle: 'bold',
              fill: '#000000',
              align: 'center',
              verticalAlign: 'middle',
            })
          )
          artLayer.add(group)
        }
        continue
      }

      const imgAspect = imgEl.width / Math.max(1, imgEl.height)
      const boxAspect = boxW / Math.max(1, boxH)
      let drawW = boxW
      let drawH = boxH
      if (imgAspect > boxAspect) {
        drawH = boxW / imgAspect
      } else {
        drawW = boxH * imgAspect
      }
      const drawX = boxX + (boxW - drawW) / 2
      const drawY = boxY + (boxH - drawH) / 2

      artLayer.add(
        new Konva.Image({
          image: imgEl,
          x: drawX + drawW / 2,
          y: drawY + drawH / 2,
          offsetX: drawW / 2,
          offsetY: drawH / 2,
          width: drawW,
          height: drawH,
          rotation: layer.rotationDeg || 0,
          opacity: 0.95,
        })
      )
    }

    stage.add(artLayer)
    stage.draw()
  }, [stageSize, resolvedShirtSrc, sideLayers, loadedTick, mainZone, showGuide])

  useEffect(() => {
    return () => {
      stageRef.current?.destroy()
      stageRef.current = null
    }
  }, [])

  return (
    <div className="space-y-2.5 font-[var(--font-body)]">
      {/* Row 1: Side Switch + Reset */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex border border-border bg-card p-0.5 shrink-0">
          {(['FRONT', 'BACK'] as const).map((side) => {
            const active = activeSide === side
            const hasDesign = side === 'FRONT' ? Boolean(frontMainLayer) : Boolean(backMainLayer)
            return (
              <button
                key={side}
                type="button"
                onClick={() => onSwitchSide(side)}
                className={`px-3.5 sm:px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{side}</span>
                {hasDesign && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-primary-foreground' : 'bg-primary'
                    }`}
                  />
                )}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {layers.length > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive/50 text-xs font-semibold transition-colors bg-card whitespace-nowrap"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop/Tablet Action Strip (kept inside scrollable panel on mobile so top stays clean) */}
      {(onJumpToAddons || (customUploadEnabled && onOpenCustomUpload)) && (
        <div className="hidden md:grid grid-cols-2 gap-2">
          {onJumpToAddons && (
            <button
              type="button"
              onClick={onJumpToAddons}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-primary/50 bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} className="shrink-0" />
              <span>Logos &amp; Sleeves</span>
            </button>
          )}
          {customUploadEnabled && onOpenCustomUpload && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-border hover:border-primary text-foreground hover:text-primary text-xs font-semibold transition-colors bg-card whitespace-nowrap"
            >
              <Upload size={13} className="shrink-0" />
              <span>Upload Art</span>
            </button>
          )}
        </div>
      )}

      {/* Studio Garment Stage */}
      <div className="relative bg-[#f3f2ef] border border-border/60 overflow-hidden flex items-center justify-center">
        <div
          ref={containerRef}
          className="w-full max-w-[380px] sm:max-w-[400px] md:max-w-[440px] aspect-[1/0.88] select-none mx-auto"
        />
        <span className="hidden sm:inline-block absolute top-2.5 left-2.5 bg-neutral-900/80 text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
          {activeSide} View
        </span>
        {isLoadingShirt && (
          <span className="absolute top-2.5 right-2.5 bg-neutral-900/80 text-white px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1.5">
            <Loader2 size={11} className="animate-spin" />
            Loading color...
          </span>
        )}
      </div>

      {/* Unified Side Status Pills */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className={`flex items-center justify-between gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 border text-xs transition-all min-w-0 ${
            activeSide === 'FRONT'
              ? 'border-primary bg-primary/10'
              : 'border-border bg-card hover:border-primary/40'
          }`}
        >
          <button
            type="button"
            onClick={() => onSwitchSide('FRONT')}
            className="flex-1 text-left truncate min-w-0"
          >
            <span className="font-bold uppercase text-[10px] tracking-wider text-primary mr-1">
              Front:
            </span>
            <span className="font-medium text-foreground">
              {frontMainLayer ? frontMainLayer.title : 'Empty'}
            </span>
          </button>
          {frontMainLayer && (
            <button
              type="button"
              onClick={() => onClearSide('FRONT')}
              aria-label="Clear front design"
              className="p-0.5 text-muted-foreground hover:text-destructive shrink-0"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div
          className={`flex items-center justify-between gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 border text-xs transition-all min-w-0 ${
            activeSide === 'BACK'
              ? 'border-primary bg-primary/10'
              : 'border-border bg-card hover:border-primary/40'
          }`}
        >
          <button
            type="button"
            onClick={() => onSwitchSide('BACK')}
            className="flex-1 text-left truncate min-w-0"
          >
            <span className="font-bold uppercase text-[10px] tracking-wider text-primary mr-1">
              Back:
            </span>
            {backMainLayer ? (
              <span className="font-medium text-foreground">{backMainLayer.title}</span>
            ) : (
              <span className="text-muted-foreground whitespace-nowrap">+₹100</span>
            )}
          </button>
          {backMainLayer && (
            <button
              type="button"
              onClick={() => onClearSide('BACK')}
              aria-label="Clear back design"
              className="p-0.5 text-muted-foreground hover:text-destructive shrink-0"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Prominent +₹100 Two-Side Print Prompt */}
      {frontMainLayer && !backMainLayer && activeSide === 'FRONT' && (
        <button
          type="button"
          onClick={() => onSwitchSide('BACK')}
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-primary/10 border border-primary/40 hover:bg-primary/15 transition-colors text-left text-xs"
        >
          <span className="flex-1 min-w-0 font-semibold text-foreground leading-snug">
            <Sparkles size={13} className="inline text-primary mr-1.5 -mt-0.5" />
            Add a Back print for <strong className="text-primary whitespace-nowrap">+₹100</strong>{' '}
            <span className="text-muted-foreground font-normal whitespace-nowrap">(₹999 total)</span>
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wider text-primary whitespace-nowrap shrink-0">
            Add Back →
          </span>
        </button>
      )}

      {/* Optional Add-ons Summary Chips */}
      {layers.some((l) => l.layerType === 'ADDON') && (
        <div className="flex flex-wrap gap-1.5">
          {layers
            .filter((l) => l.layerType === 'ADDON')
            .filter((l, idx, arr) => {
              if (l.placementKey !== 'right_sleeve') return true
              return !arr.some((other) => other.placementKey === 'left_sleeve')
            })
            .map((layer) => {
              const isSleeve = layer.placementKey === 'left_sleeve' || layer.placementKey === 'right_sleeve'
              return (
                <span
                  key={layer.uid}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-border bg-card text-[11px] max-w-full"
                >
                  <span className="font-bold text-primary shrink-0">+</span>
                  <span className="truncate">{layer.title}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSleeve) {
                        layers
                          .filter(
                            (l) =>
                              l.layerType === 'ADDON' &&
                              (l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve')
                          )
                          .forEach((l) => onRemoveLayer(l.uid))
                      } else {
                        onRemoveLayer(layer.uid)
                      }
                    }}
                    aria-label={`Remove ${layer.title}`}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                  >
                    <X size={12} />
                  </button>
                </span>
              )
            })}
        </div>
      )}
    </div>
  )
}

interface TshirtMobileMiniBarProps {
  frontMockupUrl: string
  backMockupUrl: string
  activeSide: 'FRONT' | 'BACK'
  onSwitchSide: (side: 'FRONT' | 'BACK') => void
  layers: CanvasLayer[]
  onOpenZoomModal: () => void
}

export function TshirtMobileMiniBar({
  frontMockupUrl,
  backMockupUrl,
  activeSide,
  onSwitchSide,
  layers,
  onOpenZoomModal,
}: TshirtMobileMiniBarProps) {
  const frontMain = layers.find((l) => l.side === 'FRONT' && l.layerType !== 'ADDON')
  const backMain = layers.find((l) => l.side === 'BACK' && l.layerType !== 'ADDON')
  const previewLayers = layers.map((l) => ({
    label: l.title,
    side: l.side,
    placementKey: l.placementKey,
    previewUrl: l.previewUrl,
    normX: l.normX,
    normY: l.normY,
    normWidth: l.normWidth,
    normHeight: l.normHeight,
    rotationDeg: l.rotationDeg,
  }))

  return (
    <div className="md:hidden sticky top-16 z-30 -mx-4 px-3 py-2 bg-background/95 backdrop-blur-md border-b border-border/80 shadow-md flex items-center gap-2.5 font-[var(--font-body)]">
      <CustomTshirtThumbnail
        frontImage={frontMockupUrl}
        backImage={backMockupUrl}
        preferredSide={activeSide}
        layers={previewLayers}
        alt="Live tee preview"
        onClick={onOpenZoomModal}
        className="w-14"
      />

      <div className="flex-1 min-w-0 space-y-1">
        <div className="inline-flex border border-border bg-card p-0.5">
          {(['FRONT', 'BACK'] as const).map((side) => {
            const active = activeSide === side
            const has = side === 'FRONT' ? Boolean(frontMain) : Boolean(backMain)
            return (
              <button
                key={side}
                type="button"
                onClick={() => onSwitchSide(side)}
                className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                }`}
              >
                {side}
                {has && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-primary-foreground' : 'bg-primary'
                    }`}
                  />
                )}
              </button>
            )
          })}
        </div>
        <p className="text-[11px] text-muted-foreground truncate">
          {activeSide === 'FRONT'
            ? frontMain
              ? `Front: ${frontMain.title}`
              : 'Tap any design below'
            : backMain
            ? `Back: ${backMain.title}`
            : 'Tap any design for Back (+₹100)'}
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenZoomModal}
        className="px-2.5 py-1.5 border border-primary/50 bg-primary/10 text-primary text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
      >
        <Maximize2 size={12} />
        Zoom
      </button>
    </div>
  )
}
