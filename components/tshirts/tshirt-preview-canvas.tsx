'use client'

import { useEffect, useRef, useState } from 'react'
import Konva from 'konva'
import { RotateCcw, Trash2, Layers, Upload } from 'lucide-react'
import type { CanvasLayer, PrintZone } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface TshirtPreviewCanvasProps {
  mockupUrl: string | null
  garmentHexColor: string
  activeSide: 'FRONT' | 'BACK'
  onSwitchSide: (side: 'FRONT' | 'BACK') => void
  layers: CanvasLayer[]
  selectedLayerUid: string | null
  onSelectLayer: (uid: string | null) => void
  onUpdateLayer: (uid: string, patch: Partial<CanvasLayer>) => void
  onRemoveLayer: (uid: string) => void
  onResetAll: () => void
  onOpenCustomUpload?: () => void
  customUploadEnabled: boolean
  printZones: PrintZone[]
  activePlacementKey: string
  onSelectPlacementKey: (key: string) => void
}

const ASPECT_RATIO = 5 / 6 // width / height

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

export function TshirtPreviewCanvas({
  mockupUrl,
  garmentHexColor,
  activeSide,
  onSwitchSide,
  layers,
  selectedLayerUid,
  onSelectLayer,
  onUpdateLayer,
  onRemoveLayer,
  onResetAll,
  onOpenCustomUpload,
  customUploadEnabled,
  printZones,
  activePlacementKey,
  onSelectPlacementKey,
}: TshirtPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const [stageSize, setStageSize] = useState({ width: 460, height: 552 })
  const [loadedTick, setLoadedTick] = useState(0)

  const sideZones = printZones.filter((z) => z.side === activeSide)
  const sideLayers = layers.filter((l) => l.side === activeSide)
  const activeZone = sideZones.find((z) => z.placementKey === activePlacementKey) || sideZones[0]

  // Responsive container measurement
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const w = Math.max(280, Math.min(540, el.clientWidth))
      const h = Math.round(w / ASPECT_RATIO)
      setStageSize({ width: w, height: h })
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  // Preload images needed for current view
  useEffect(() => {
    const urls = new Set<string>()
    if (mockupUrl) urls.add(resolveImageUrl(mockupUrl))
    for (const l of sideLayers) {
      if (l.previewUrl) urls.add(resolveImageUrl(l.previewUrl))
    }

    let cancelled = false
    urls.forEach((url) => {
      if (imageCacheRef.current.has(url)) return
      loadHtmlImage(url)
        .then((img) => {
          if (!cancelled) {
            imageCacheRef.current.set(url, img)
            setLoadedTick((t) => t + 1)
          }
        })
        .catch(() => {
          // Retry without crossOrigin if external image lacks CORS headers
          const fallbackImg = new window.Image()
          fallbackImg.onload = () => {
            if (!cancelled) {
              imageCacheRef.current.set(url, fallbackImg)
              setLoadedTick((t) => t + 1)
            }
          }
          fallbackImg.src = url
        })
    })
    return () => {
      cancelled = true
    }
  }, [mockupUrl, sideLayers])

  // Render Konva stage & layers cleanly without full-page refreshes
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

    // Layer 1: Base Garment Mockup
    const baseLayer = new Konva.Layer()
    const bgRect = new Konva.Rect({
      x: 0,
      y: 0,
      width: W,
      height: H,
      fill: '#f4f4f2',
      listening: true,
    })
    bgRect.on('click tap', () => onSelectLayer(null))
    baseLayer.add(bgRect)

    if (mockupUrl) {
      const resolvedMockup = resolveImageUrl(mockupUrl)
      const mockupImg = imageCacheRef.current.get(resolvedMockup)
      if (mockupImg) {
        const scale = Math.min(W / mockupImg.width, H / mockupImg.height)
        const drawW = mockupImg.width * scale
        const drawH = mockupImg.height * scale
        const kMockup = new Konva.Image({
          image: mockupImg,
          x: (W - drawW) / 2,
          y: (H - drawH) / 2,
          width: drawW,
          height: drawH,
          listening: true,
        })
        kMockup.on('click tap', () => onSelectLayer(null))
        baseLayer.add(kMockup)
      }
    } else {
      // Clean fallback silhouette tinted by selected color if mockup hasn't been uploaded yet
      const fallbackText = new Konva.Text({
        x: 20,
        y: H / 2 - 10,
        width: W - 40,
        align: 'center',
        text: `${activeSide} MOCKUP`,
        fontSize: 14,
        fill: '#888',
      })
      baseLayer.add(fallbackText)
    }
    stage.add(baseLayer)

    // Layer 2: Print zone guides
    const guideLayer = new Konva.Layer({ listening: false })
    for (const zone of sideZones) {
      const isActive = zone.placementKey === (activeZone?.placementKey || '')
      guideLayer.add(
        new Konva.Rect({
          x: zone.normX * W,
          y: zone.normY * H,
          width: zone.normWidth * W,
          height: zone.normHeight * H,
          stroke: isActive ? '#d4af37' : 'rgba(120,120,120,0.35)',
          strokeWidth: isActive ? 1.5 : 1,
          dash: [6, 4],
          cornerRadius: 4,
        })
      )
    }
    stage.add(guideLayer)

    // Layer 3..6: Artwork layers (DESIGN -> ADDON -> CUSTOM_UPLOAD sorted deterministically)
    const artLayer = new Konva.Layer()
    const layerPriority: Record<CanvasLayer['layerType'], number> = {
      DESIGN: 1,
      ADDON: 2,
      CUSTOM_UPLOAD: 3,
    }
    const orderedLayers = [...sideLayers].sort(
      (a, b) => layerPriority[a.layerType] - layerPriority[b.layerType]
    )

    let selectedNode: Konva.Image | null = null
    let selectedZoneForNode: PrintZone | undefined

    for (const layer of orderedLayers) {
      const resolvedUrl = resolveImageUrl(layer.previewUrl)
      const imgEl = imageCacheRef.current.get(resolvedUrl)
      if (!imgEl) continue

      const zone = sideZones.find((z) => z.placementKey === layer.placementKey)
      const x = layer.normX * W
      const y = layer.normY * H
      const w = layer.normWidth * W
      const h = layer.normHeight * H

      const isSelected = layer.uid === selectedLayerUid
      const node: Konva.Image = new Konva.Image({
        image: imgEl,
        x,
        y,
        width: w,
        height: h,
        rotation: layer.rotationDeg || 0,
        draggable: isSelected,
        dragBoundFunc(this: Konva.Node, pos: Konva.Vector2d): Konva.Vector2d {
          if (!zone) return pos
          const minX = zone.normX * W
          const minY = zone.normY * H
          const maxX = (zone.normX + zone.normWidth) * W - this.width() * this.scaleX()
          const maxY = (zone.normY + zone.normHeight) * H - this.height() * this.scaleY()
          return {
            x: Math.max(minX, Math.min(Math.max(minX, maxX), pos.x)),
            y: Math.max(minY, Math.min(Math.max(minY, maxY), pos.y)),
          }
        },
      })

      node.on('click tap', (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
        e.cancelBubble = true
        onSelectLayer(layer.uid)
        onSelectPlacementKey(layer.placementKey)
      })

      node.on('dragend', () => {
        onUpdateLayer(layer.uid, {
          normX: Number((node.x() / W).toFixed(4)),
          normY: Number((node.y() / H).toFixed(4)),
        })
      })

      node.on('transformend', () => {
        const nextW = Math.max(16, node.width() * node.scaleX())
        const nextH = Math.max(16, node.height() * node.scaleY())
        node.scaleX(1)
        node.scaleY(1)

        let clampedX = node.x()
        let clampedY = node.y()
        let clampedW = nextW
        let clampedH = nextH

        if (zone) {
          const zx = zone.normX * W
          const zy = zone.normY * H
          const zw = zone.normWidth * W
          const zh = zone.normHeight * H
          // Keep aspect ratio and fit inside zone
          if (clampedW > zw) {
            const ratio = zw / clampedW
            clampedW = zw
            clampedH *= ratio
          }
          if (clampedH > zh) {
            const ratio = zh / clampedH
            clampedH = zh
            clampedW *= ratio
          }
          clampedX = Math.max(zx, Math.min(zx + zw - clampedW, clampedX))
          clampedY = Math.max(zy, Math.min(zy + zh - clampedH, clampedY))
        }

        onUpdateLayer(layer.uid, {
          normX: Number((clampedX / W).toFixed(4)),
          normY: Number((clampedY / H).toFixed(4)),
          normWidth: Number((clampedW / W).toFixed(4)),
          normHeight: Number((clampedH / H).toFixed(4)),
          rotationDeg: Number((node.rotation() % 360).toFixed(2)),
        })
      })

      artLayer.add(node)
      if (isSelected) {
        selectedNode = node
        selectedZoneForNode = zone
      }
    }

    if (selectedNode) {
      const tr = new Konva.Transformer({
        nodes: [selectedNode],
        keepRatio: true,
        rotateEnabled: true,
        enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
        borderStroke: '#d4af37',
        anchorStroke: '#d4af37',
        anchorFill: '#ffffff',
        anchorSize: 9,
        boundBoxFunc(oldBox, newBox) {
          if (newBox.width < 24 || newBox.height < 24) return oldBox
          if (selectedZoneForNode) {
            const maxW = selectedZoneForNode.normWidth * W
            const maxH = selectedZoneForNode.normHeight * H
            if (newBox.width > maxW + 4 || newBox.height > maxH + 4) return oldBox
          }
          return newBox
        },
      })
      artLayer.add(tr)
    }

    stage.add(artLayer)
    stage.draw()
  }, [
    stageSize,
    mockupUrl,
    garmentHexColor,
    activeSide,
    sideZones,
    sideLayers,
    selectedLayerUid,
    activeZone,
    loadedTick,
    onSelectLayer,
    onSelectPlacementKey,
    onUpdateLayer,
  ])

  useEffect(() => {
    return () => {
      stageRef.current?.destroy()
      stageRef.current = null
    }
  }, [])

  return (
    <div className="space-y-4">
      {/* Top Bar: Front/Back Switch + Custom Upload Trigger + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-border bg-muted/40 p-1">
          {(['FRONT', 'BACK'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => onSwitchSide(side)}
              className={`px-5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-widest transition-all ${
                activeSide === side
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {side}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {customUploadEnabled && onOpenCustomUpload && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              <Upload size={14} />
              Upload Artwork
            </button>
          )}
          {layers.length > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Placement Zone Pills for active side */}
      {sideZones.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Print Zone:
          </span>
          {sideZones.map((zone) => {
            const occupied = layers.some((l) => l.placementKey === zone.placementKey)
            const active = zone.placementKey === (activeZone?.placementKey || '')
            return (
              <button
                key={zone.placementKey}
                type="button"
                onClick={() => onSelectPlacementKey(zone.placementKey)}
                className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border transition-all ${
                  active
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {zone.name} ({zone.maxWidthInches}&quot;×{zone.maxHeightInches}&quot;)
                {occupied ? ' ●' : ''}
              </button>
            )
          })}
        </div>
      )}

      {/* Konva Canvas Container */}
      <div className="relative flex justify-center bg-card border border-border rounded-2xl p-3 sm:p-4 shadow-sm overflow-hidden">
        <div
          ref={containerRef}
          className="w-full max-w-[500px] aspect-[5/6] rounded-xl overflow-hidden bg-[#f4f4f2] select-none"
        />
        <div className="absolute bottom-5 left-5 bg-background/85 backdrop-blur-md border border-border px-2.5 py-1 rounded-md text-[10px] font-mono text-muted-foreground pointer-events-none">
          {activeZone
            ? `Zone: ${activeZone.name} · Max ${activeZone.maxWidthInches}×${activeZone.maxHeightInches} in`
            : `${activeSide} Preview`}
        </div>
      </div>

      {/* Active Layer Pills */}
      {layers.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            <Layers size={13} className="text-primary" />
            Applied Artwork ({layers.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {layers.map((layer) => {
              const isSelected = layer.uid === selectedLayerUid
              return (
                <div
                  key={layer.uid}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border bg-muted/30 text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => {
                    onSwitchSide(layer.side === 'BACK' ? 'BACK' : 'FRONT')
                    onSelectLayer(layer.uid)
                    onSelectPlacementKey(layer.placementKey)
                  }}
                >
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-background border border-border">
                    {layer.side}
                  </span>
                  <span className="font-semibold max-w-[140px] truncate">{layer.title}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${layer.title}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveLayer(layer.uid)
                    }}
                    className="p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
