'use client'

import { useEffect, useRef, useState } from 'react'
import Konva from 'konva'
import { RotateCcw, Upload, X, Sparkles, Maximize2, Loader2, Type, Crosshair } from 'lucide-react'
import type { CanvasLayer, PrintZone } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

function resolveLayerUrl(src?: string | null): string {
  if (!src) return ''
  if (src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/mockups/')) {
    return src
  }
  return resolveImageUrl(src) || src
}

interface TshirtPreviewCanvasProps {
  mockupUrl: string | null
  preloadUrls?: string[]
  colorSlug?: string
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
  onMoveLayerPlacement?: (
    uid: string,
    placementKey: 'front_centre' | 'back_centre' | 'left_chest'
  ) => void
  onRemoveLayer: (uid: string) => void
  onClearSide: (side: 'FRONT' | 'BACK') => void
  onResetAll: () => void
  onOpenCustomUpload?: () => void
  onOpenCustomText?: () => void
  onJumpToAddons?: () => void
  onOpenZoomModal?: () => void
  onOpenFocusEditor?: () => void
  canvasZoom?: number
  onZoomChange?: (zoom: number) => void
  enablePanZoom?: boolean
  showResizeControls?: boolean
  showActionStrip?: boolean
  stageMaxWidthClass?: string
  maxStageWidth?: number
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
  selectedLayerUid,
  onSelectLayer,
  onUpdateLayerRect,
  onMoveLayerPlacement,
  onRemoveLayer,
  onClearSide,
  onResetAll,
  onOpenCustomUpload,
  onOpenCustomText,
  onJumpToAddons,
  onOpenZoomModal,
  onOpenFocusEditor,
  canvasZoom = 1,
  onZoomChange,
  enablePanZoom = false,
  showResizeControls = true,
  showActionStrip = false,
  stageMaxWidthClass = 'max-w-[270px] sm:max-w-[320px] md:max-w-full',
  maxStageWidth = 500,
  customUploadEnabled,
}: TshirtPreviewCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const lastShirtImgRef = useRef<HTMLImageElement | null>(null)
  const [stageSize, setStageSize] = useState({ width: 380, height: Math.round(380 * STAGE_VISIBLE_RATIO) })
  const [loadedTick, setLoadedTick] = useState(0)
  const [isLoadingShirt, setIsLoadingShirt] = useState(false)
  const [showGuide, setShowGuide] = useState(true)
  const [showHandles, setShowHandles] = useState(false)
  const [revealTick, setRevealTick] = useState(0)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const panOffsetRef = useRef({ x: 0, y: 0 })
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null)
  const baseLayerRef = useRef<Konva.Layer | null>(null)
  const artLayerRef = useRef<Konva.Layer | null>(null)

  const resolvedShirtSrc =
    mockupUrl && !mockupUrl.includes('images.unsplash.com')
      ? mockupUrl.startsWith('/mockups/')
        ? mockupUrl
        : resolveImageUrl(mockupUrl)
      : `/mockups/tshirts/oversized-${colorSlug}-${activeSide.toLowerCase()}.png`

  const sideLayers = layers.filter((l) => l.side === activeSide)
  const frontMainLayer = layers.find(
    (l) => l.side === 'FRONT' && l.layerType !== 'ADDON' && l.placementKey !== 'left_chest'
  )
  const backMainLayer = layers.find(
    (l) => l.side === 'BACK' && l.layerType !== 'ADDON' && l.placementKey !== 'left_chest'
  )
  const activeMainUid = (activeSide === 'BACK' ? backMainLayer : frontMainLayer)?.uid || null

  // Show dashed guide + resize handles briefly on apply/edit/tap, then auto-hide after 3.5s so preview looks clean
  useEffect(() => {
    setShowGuide(true)
    if (enablePanZoom && selectedLayerUid) {
      setShowHandles(true)
    }
    if (!activeMainUid && !selectedLayerUid) {
      setShowHandles(false)
      return
    }
    const timer = setTimeout(() => {
      if (activeMainUid) setShowGuide(false)
      setShowHandles(false)
    }, 3500)
    return () => clearTimeout(timer)
  }, [activeMainUid, activeSide, selectedLayerUid, layers, enablePanZoom, revealTick])

  const mainZone = activePrintZones.find(
    (z) => z.placementKey === (activeSide === 'BACK' ? 'back_centre' : 'front_centre')
  )

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const update = () => {
      const w = Math.max(220, Math.min(maxStageWidth, el.clientWidth))
      const h = Math.round(w * STAGE_VISIBLE_RATIO)
      setStageSize({ width: w, height: h })
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [maxStageWidth])

  // Clamp or reset camera pan offset whenever zoom changes
  useEffect(() => {
    if (canvasZoom <= 1) {
      panOffsetRef.current = { x: 0, y: 0 }
      setPanOffset({ x: 0, y: 0 })
      return
    }
    const maxPanX = Math.max(0, (stageSize.width * canvasZoom - stageSize.width) / 2)
    const maxPanY = Math.max(0, (stageSize.height * canvasZoom - stageSize.height) / 2)
    const nextX = Math.max(-maxPanX, Math.min(maxPanX, panOffsetRef.current.x))
    const nextY = Math.max(-maxPanY, Math.min(maxPanY, panOffsetRef.current.y))
    panOffsetRef.current = { x: nextX, y: nextY }
    setPanOffset({ x: nextX, y: nextY })
  }, [canvasZoom, stageSize])

  // Mouse-wheel zoom & two-finger pinch zoom inside Focus Studio
  useEffect(() => {
    const vp = viewportRef.current
    if (!vp || !enablePanZoom || !onZoomChange) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const next = Math.max(1, Math.min(2.5, Number((canvasZoom - e.deltaY * 0.0015).toFixed(2))))
      onZoomChange(next)
    }

    const touchDist = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX
      const dy = touches[0].clientY - touches[1].clientY
      return Math.hypot(dx, dy)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault()
        panDragRef.current = null
        pinchRef.current = { startDist: touchDist(e.touches), startZoom: canvasZoom }
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault()
        const ratio = touchDist(e.touches) / Math.max(10, pinchRef.current.startDist)
        const next = Math.max(1, Math.min(2.5, Number((pinchRef.current.startZoom * ratio).toFixed(2))))
        onZoomChange(next)
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchRef.current = null
      }
    }

    vp.addEventListener('wheel', onWheel, { passive: false })
    vp.addEventListener('touchstart', onTouchStart, { passive: false })
    vp.addEventListener('touchmove', onTouchMove, { passive: false })
    vp.addEventListener('touchend', onTouchEnd)
    return () => {
      vp.removeEventListener('wheel', onWheel)
      vp.removeEventListener('touchstart', onTouchStart)
      vp.removeEventListener('touchmove', onTouchMove)
      vp.removeEventListener('touchend', onTouchEnd)
    }
  }, [enablePanZoom, onZoomChange, canvasZoom])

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
      const u = resolveLayerUrl(l.previewUrl)
      if (u) urls.add(u)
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

    const W = stageSize.width
    const H = stageSize.height

    if (!stageRef.current) {
      stageRef.current = new Konva.Stage({
        container,
        width: W,
        height: H,
      })
    } else {
      stageRef.current.width(W)
      stageRef.current.height(H)
    }

    const stage = stageRef.current
    stage.destroyChildren()
    stage.off('mousedown touchstart mousemove touchmove mouseup touchend')
    const logicalH = Math.round(W / ASPECT_RATIO)
    const effScale = STAGE_CROP_ZOOM * canvasZoom

    // Layer 1: Background fill + evenly cropped Flat-Lay Studio Garment Photo
    const bgLayer = new Konva.Layer({ listening: false })
    bgLayer.add(new Konva.Rect({ x: 0, y: 0, width: W, height: H, fill: '#f3f2ef' }))
    stage.add(bgLayer)

    const sharedTransform = {
      listening: false,
      x: W / 2 + panOffset.x,
      y: H / 2 + panOffset.y,
      offsetX: W / 2,
      offsetY: logicalH / 2,
      scaleX: effScale,
      scaleY: effScale,
    }

    const baseLayer = new Konva.Layer(sharedTransform)
    baseLayerRef.current = baseLayer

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

    // Layer 2: Interactive, zone-clamped artwork & text layers synced to logical 3:4 mockup bounds
    const artLayer = new Konva.Layer({ ...sharedTransform, listening: true })
    artLayerRef.current = artLayer
    const priority: Record<CanvasLayer['layerType'], number> = {
      DESIGN: 1,
      CUSTOM_UPLOAD: 2,
      CUSTOM_TEXT: 3,
      ADDON: 4,
    }
    const ordered = [...sideLayers].sort((a, b) => priority[a.layerType] - priority[b.layerType])
    let selectedKonvaNode: Konva.Image | null = null
    let selectedKonvaZone: PrintZone | undefined = undefined

    for (const layer of ordered) {
      const url = resolveLayerUrl(layer.previewUrl)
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
            listening: false,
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

      const zone = activePrintZones.find((z) => z.placementKey === layer.placementKey)
      const isSleeve = layer.placementKey === 'left_sleeve' || layer.placementKey === 'right_sleeve'
      const isResizable = !isSleeve && Boolean(zone)
      const isSelected = layer.uid === selectedLayerUid

      const imgNode = new Konva.Image({
        image: imgEl,
        x: drawX + drawW / 2,
        y: drawY + drawH / 2,
        offsetX: drawW / 2,
        offsetY: drawH / 2,
        width: drawW,
        height: drawH,
        rotation: layer.rotationDeg || 0,
        opacity: 0.96,
        listening: isResizable,
        draggable: isResizable && isSelected,
        dragBoundFunc:
          zone && isResizable
            ? (absPos) => {
                const inv = artLayer.getAbsoluteTransform().copy().invert()
                const local = inv.point(absPos)
                const minCx = zone.normX * W + drawW / 2
                const maxCx = (zone.normX + zone.normWidth) * W - drawW / 2
                const minCy = zone.normY * logicalH + drawH / 2
                const maxCy = (zone.normY + zone.normHeight) * logicalH - drawH / 2
                const clampedLocal = {
                  x: Math.max(minCx, Math.min(maxCx, local.x)),
                  y: Math.max(minCy, Math.min(maxCy, local.y)),
                }
                return artLayer.getAbsoluteTransform().point(clampedLocal)
              }
            : undefined,
      })

      if (isResizable && zone) {
        imgNode.on('click tap dragstart transformstart', (evt) => {
          evt.cancelBubble = true
          setShowGuide(true)
          setShowHandles(true)
          setRevealTick((t) => t + 1)
          onSelectLayer(layer.uid)
        })

        imgNode.on('dragend', () => {
          const left = imgNode.x() - drawW / 2
          const top = imgNode.y() - drawH / 2
          const clampedX = Math.max(
            zone.normX,
            Math.min(zone.normX + zone.normWidth - drawW / W, left / W)
          )
          const clampedY = Math.max(
            zone.normY,
            Math.min(zone.normY + zone.normHeight - drawH / logicalH, top / logicalH)
          )
          onUpdateLayerRect(layer.uid, clampedX, clampedY, drawW / W, drawH / logicalH)
        })

        imgNode.on('transformend', () => {
          const sx = imgNode.scaleX()
          const sy = imgNode.scaleY()
          const avgScale = (sx + sy) / 2
          let nextW = Math.max(zone.normWidth * 0.2, (drawW * avgScale) / W)
          let nextH = Math.max(zone.normHeight * 0.12, (drawH * avgScale) / logicalH)
          // Clamp proportionally if either side exceeds the zone
          if (nextW > zone.normWidth) {
            const k = zone.normWidth / nextW
            nextW *= k
            nextH *= k
          }
          if (nextH > zone.normHeight) {
            const k = zone.normHeight / nextH
            nextW *= k
            nextH *= k
          }
          const left = imgNode.x() - (nextW * W) / 2
          const top = imgNode.y() - (nextH * logicalH) / 2
          const clampedX = Math.max(zone.normX, Math.min(zone.normX + zone.normWidth - nextW, left / W))
          const clampedY = Math.max(
            zone.normY,
            Math.min(zone.normY + zone.normHeight - nextH, top / logicalH)
          )
          imgNode.scaleX(1)
          imgNode.scaleY(1)
          onUpdateLayerRect(layer.uid, clampedX, clampedY, nextW, nextH)
        })

        if (isSelected) {
          selectedKonvaNode = imgNode
          selectedKonvaZone = zone
        }
      }

      artLayer.add(imgNode)
    }

    if (enablePanZoom && selectedKonvaNode && selectedKonvaZone && showHandles) {
      const z = selectedKonvaZone
      const tr = new Konva.Transformer({
        nodes: [selectedKonvaNode],
        enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        rotateEnabled: false,
        keepRatio: true,
        borderStroke: '#eab308',
        borderStrokeWidth: 1.5,
        borderDash: [4, 3],
        anchorStroke: '#eab308',
        anchorFill: '#111111',
        anchorSize: 9,
        padding: 2,
        boundBoxFunc: (oldBox, newBox) => {
          const minDim = 8
          const maxBoxW = z.normWidth * W * effScale
          const maxBoxH = z.normHeight * logicalH * effScale
          if (
            newBox.width < minDim ||
            newBox.height < minDim ||
            newBox.width > maxBoxW + 4 ||
            newBox.height > maxBoxH + 4
          ) {
            return oldBox
          }
          return newBox
        },
      })
      artLayer.add(tr)
    }

    stage.add(artLayer)
    stage.draw()

    // Tapping inside the print area brings back guides + resize handles cleanly
    if (enablePanZoom) {
      stage.on('click tap', (evt) => {
        const tgt = evt.target
        if (tgt !== stage && (tgt.draggable() || tgt.getParent()?.className === 'Transformer')) {
          return
        }
        if (activeMainUid) {
          onSelectLayer(activeMainUid)
        }
        setShowGuide(true)
        setShowHandles(true)
        setRevealTick((t) => t + 1)
      })
    }

    // Smooth 60fps Drag-to-Pan when zoomed in (> 100%) on empty shirt/background
    if (enablePanZoom && canvasZoom > 1) {
      const getClientXY = (evt: any) => {
        const e = evt.evt
        if (e?.touches?.length === 1) return { x: e.touches[0].clientX, y: e.touches[0].clientY }
        if (typeof e?.clientX === 'number') return { x: e.clientX, y: e.clientY }
        return null
      }

      stage.on('mousedown touchstart', (evt) => {
        if (evt.evt?.touches?.length > 1) return
        const target = evt.target
        if (target !== stage && (target.draggable() || target.getParent()?.className === 'Transformer')) {
          return
        }
        const pt = getClientXY(evt)
        if (!pt) return
        panDragRef.current = {
          startX: pt.x,
          startY: pt.y,
          origX: panOffsetRef.current.x,
          origY: panOffsetRef.current.y,
        }
      })

      stage.on('mousemove touchmove', (evt) => {
        if (!panDragRef.current) return
        if (evt.evt?.touches?.length > 1) {
          panDragRef.current = null
          return
        }
        const pt = getClientXY(evt)
        if (!pt) return
        const maxPanX = Math.max(0, (W * canvasZoom - W) / 2)
        const maxPanY = Math.max(0, (H * canvasZoom - H) / 2)
        const nx = Math.max(-maxPanX, Math.min(maxPanX, panDragRef.current.origX + (pt.x - panDragRef.current.startX)))
        const ny = Math.max(-maxPanY, Math.min(maxPanY, panDragRef.current.origY + (pt.y - panDragRef.current.startY)))
        panOffsetRef.current = { x: nx, y: ny }
        baseLayerRef.current?.position({ x: W / 2 + nx, y: H / 2 + ny })
        artLayerRef.current?.position({ x: W / 2 + nx, y: H / 2 + ny })
        stage.batchDraw()
      })

      const finishPan = () => {
        if (!panDragRef.current) return
        panDragRef.current = null
        setPanOffset({ ...panOffsetRef.current })
      }
      stage.on('mouseup touchend', finishPan)
    }
  }, [
    stageSize,
    canvasZoom,
    panOffset,
    enablePanZoom,
    resolvedShirtSrc,
    sideLayers,
    loadedTick,
    mainZone,
    showGuide,
    showHandles,
    selectedLayerUid,
    activeMainUid,
    activePrintZones,
  ])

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

      {/* Optional Action Strip (hidden in clean overview mode) */}
      {showActionStrip && (onJumpToAddons || (customUploadEnabled && onOpenCustomUpload) || onOpenCustomText) && (
        <div className="hidden md:grid grid-cols-3 gap-2">
          {onJumpToAddons && (
            <button
              type="button"
              onClick={onJumpToAddons}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-primary/50 bg-primary/10 text-primary hover:bg-primary/20 text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} className="shrink-0" />
              <span>Logos &amp; Sleeves</span>
            </button>
          )}
          {customUploadEnabled && onOpenCustomUpload && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-border hover:border-primary text-foreground hover:text-primary text-[11px] font-semibold transition-colors bg-card whitespace-nowrap"
            >
              <Upload size={13} className="shrink-0" />
              <span>Upload Art</span>
            </button>
          )}
          {onOpenCustomText && (
            <button
              type="button"
              onClick={onOpenCustomText}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-border hover:border-primary text-foreground hover:text-primary text-[11px] font-semibold transition-colors bg-card whitespace-nowrap"
            >
              <Type size={13} className="shrink-0" />
              <span>Add Text</span>
            </button>
          )}
        </div>
      )}

      {/* Studio Garment Stage — drag-to-pan + wheel/pinch zoom with zero scrollbars */}
      <div className={`w-full ${stageMaxWidthClass} mx-auto relative bg-[#f3f2ef] border border-border/60 overflow-hidden`}>
        <div
          ref={viewportRef}
          style={{ touchAction: enablePanZoom ? 'none' : 'pan-y' }}
          className={`w-full aspect-[1/0.88] overflow-hidden flex items-center justify-center ${
            enablePanZoom && canvasZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <div ref={containerRef} className="w-full h-full select-none" />
        </div>
        <span className="hidden sm:inline-block absolute top-2.5 left-2.5 bg-neutral-900/80 text-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider pointer-events-none">
          {activeSide} View
        </span>
        {enablePanZoom && canvasZoom > 1 && (
          <span className="hidden sm:inline-block absolute bottom-2 left-2.5 bg-neutral-900/80 text-white px-2 py-1 text-[10px] font-medium pointer-events-none">
            Drag shirt to pan · Scroll / Pinch to zoom
          </span>
        )}
        {(onOpenFocusEditor || onOpenZoomModal) && canvasZoom <= 1 && (
          <button
            type="button"
            onClick={onOpenFocusEditor || onOpenZoomModal}
            aria-label="Zoom and edit design"
            className="absolute bottom-2 right-2 bg-neutral-900/85 hover:bg-primary hover:text-primary-foreground text-white px-2.5 py-1.5 rounded-sm inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors shadow"
          >
            <Maximize2 size={12} />
            <span>{onOpenFocusEditor ? 'Edit & Zoom' : 'Zoom'}</span>
          </button>
        )}
        {isLoadingShirt && (
          <span className="absolute top-2.5 right-2.5 bg-neutral-900/80 text-white px-2.5 py-1 text-[10px] font-semibold inline-flex items-center gap-1.5 pointer-events-none">
            <Loader2 size={11} className="animate-spin" />
            Loading color...
          </span>
        )}
      </div>

      {/* Prominent Customize / Zoom Trigger in Clean Overview Mode */}
      {!showResizeControls && onOpenFocusEditor && (
        <button
          type="button"
          onClick={onOpenFocusEditor}
          className="w-full py-2.5 px-3 bg-primary/12 hover:bg-primary/20 border border-primary/50 text-primary text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Maximize2 size={14} />
          <span>{layers.length > 0 ? 'Zoom & Edit My Design' : 'Open Zoom Customizer'}</span>
        </button>
      )}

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

      {/* Vistaprint-style Safe-Zone Resize & Physical Print Readout (shown below canvas if showResizeControls is true) */}
      {showResizeControls && (
        <ActiveLayerInspector
          sideLayers={sideLayers}
          activePrintZones={activePrintZones}
          selectedLayerUid={selectedLayerUid}
          onSelectLayer={onSelectLayer}
          onUpdateLayerRect={onUpdateLayerRect}
          onMoveLayerPlacement={onMoveLayerPlacement}
          onRemoveLayer={onRemoveLayer}
        />
      )}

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

interface ActiveLayerInspectorProps {
  sideLayers: CanvasLayer[]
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
  onMoveLayerPlacement?: (
    uid: string,
    placementKey: 'front_centre' | 'back_centre' | 'left_chest'
  ) => void
  onRemoveLayer: (uid: string) => void
}

export function ActiveLayerInspector({
  sideLayers,
  activePrintZones,
  selectedLayerUid,
  onSelectLayer,
  onUpdateLayerRect,
  onMoveLayerPlacement,
  onRemoveLayer,
}: ActiveLayerInspectorProps) {
  const resizableOnSide = sideLayers.filter(
    (l) => l.placementKey !== 'left_sleeve' && l.placementKey !== 'right_sleeve'
  )
  const editLayer =
    resizableOnSide.find((l) => l.uid === selectedLayerUid) || resizableOnSide[0] || null
  const editZone = editLayer
    ? activePrintZones.find((z) => z.placementKey === editLayer.placementKey)
    : null

  if (!editLayer || !editZone) {
    return (
      <div className="p-3 border border-dashed border-border bg-card/50 text-center text-[11px] text-muted-foreground">
        Select a design, upload art, or add text on this side to resize or move it.
      </div>
    )
  }

  const fitFactor = Math.min(
    editZone.normWidth / Math.max(0.01, editLayer.normWidth),
    editZone.normHeight / Math.max(0.01, editLayer.normHeight)
  )
  const currentScalePct = Math.max(
    20,
    Math.min(100, Math.round((1 / Math.max(0.01, fitFactor)) * 100))
  )
  const physWIn = Number(
    (editZone.maxWidthInches * (editLayer.normWidth / editZone.normWidth)).toFixed(1)
  )
  const physHIn = Number(
    (editZone.maxHeightInches * (editLayer.normHeight / editZone.normHeight)).toFixed(1)
  )
  const physWCm = (physWIn * 2.54).toFixed(1)
  const physHCm = (physHIn * 2.54).toFixed(1)

  const applyScalePct = (pct: number) => {
    const clampedPct = Math.max(25, Math.min(100, pct))
    const nextW = editLayer.normWidth * fitFactor * (clampedPct / 100)
    const nextH = editLayer.normHeight * fitFactor * (clampedPct / 100)
    const cx = editLayer.normX + editLayer.normWidth / 2
    const cy = editLayer.normY + editLayer.normHeight / 2
    const nextX = Math.max(
      editZone.normX,
      Math.min(editZone.normX + editZone.normWidth - nextW, cx - nextW / 2)
    )
    const nextY = Math.max(
      editZone.normY,
      Math.min(editZone.normY + editZone.normHeight - nextH, cy - nextH / 2)
    )
    onSelectLayer(editLayer.uid)
    onUpdateLayerRect(editLayer.uid, nextX, nextY, nextW, nextH)
  }

  const handleCenter = () => {
    const nextX = editZone.normX + (editZone.normWidth - editLayer.normWidth) / 2
    const nextY = editZone.normY + (editZone.normHeight - editLayer.normHeight) / 2
    onSelectLayer(editLayer.uid)
    onUpdateLayerRect(editLayer.uid, nextX, nextY, editLayer.normWidth, editLayer.normHeight)
  }

  return (
    <div className="p-3 border border-border bg-card space-y-2.5 text-xs">
      {resizableOnSide.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {resizableOnSide.map((l) => (
            <button
              key={l.uid}
              type="button"
              onClick={() => onSelectLayer(l.uid)}
              className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border truncate max-w-[140px] ${
                editLayer.uid === l.uid
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-background text-muted-foreground'
              }`}
            >
              {l.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Print Size ({editZone.name})
          </span>
          <span className="font-mono font-bold text-primary text-[11px]">
            {physWIn}&Prime; &times; {physHIn}&Prime;{' '}
            <span className="text-muted-foreground font-normal">
              ({physWCm} &times; {physHCm} cm)
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCenter}
            title="Snap to center"
            className="px-2 py-1 border border-border hover:border-primary bg-background text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
          >
            <Crosshair size={11} />
            Center
          </button>
          <button
            type="button"
            onClick={() => onRemoveLayer(editLayer.uid)}
            title="Remove layer"
            className="p-1 border border-border hover:border-destructive text-muted-foreground hover:text-destructive bg-background cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="range"
          min={25}
          max={100}
          value={currentScalePct}
          onChange={(e) => applyScalePct(Number(e.target.value))}
          aria-label="Resize artwork within safe print zone"
          className="flex-1 accent-primary h-1.5 cursor-pointer"
        />
        <span className="font-mono text-[10px] text-muted-foreground w-8 text-right">
          {currentScalePct}%
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {[
          { label: 'S', pct: 45 },
          { label: 'M', pct: 65 },
          { label: 'L', pct: 85 },
          { label: 'Max', pct: 100 },
        ].map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => applyScalePct(preset.pct)}
            className={`py-1 border text-[10px] font-bold uppercase cursor-pointer ${
              Math.abs(currentScalePct - preset.pct) <= 5
                ? 'border-primary bg-primary/15 text-primary'
                : 'border-border bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {onMoveLayerPlacement &&
        (editLayer.layerType === 'CUSTOM_UPLOAD' ||
          editLayer.layerType === 'CUSTOM_TEXT' ||
          editLayer.layerType === 'DESIGN') && (
          <div className="pt-1.5 border-t border-border/60 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
              Move To
            </span>
            <div className="grid grid-cols-3 gap-1 flex-1 max-w-[230px]">
              {(editLayer.layerType === 'DESIGN'
                ? [
                    { key: 'front_centre', label: 'Front' },
                    { key: 'back_centre', label: 'Back' },
                  ]
                : [
                    { key: 'front_centre', label: 'Front' },
                    { key: 'back_centre', label: 'Back' },
                    { key: 'left_chest', label: 'Logo' },
                  ]
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() =>
                    onMoveLayerPlacement(
                      editLayer.uid,
                      opt.key as 'front_centre' | 'back_centre' | 'left_chest'
                    )
                  }
                  className={`py-1 border text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                    editLayer.placementKey === opt.key
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
    </div>
  )
}
