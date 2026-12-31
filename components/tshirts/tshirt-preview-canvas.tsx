'use client'

import { useEffect, useRef, useState } from 'react'
import Konva from 'konva'
import { Lock, Unlock, RotateCcw, Trash2, Upload, Check } from 'lucide-react'
import type { CanvasLayer } from './types'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'

interface TshirtPreviewCanvasProps {
  mockupUrl: string | null
  colorSlug?: string
  activeSide: 'FRONT' | 'BACK'
  onSwitchSide: (side: 'FRONT' | 'BACK') => void
  frontLocked: boolean
  backLocked: boolean
  onToggleFrontLock: () => void
  onToggleBackLock: () => void
  layers: CanvasLayer[]
  onRemoveLayer: (uid: string) => void
  onResetAll: () => void
  onOpenCustomUpload?: () => void
  customUploadEnabled: boolean
}

const ASPECT_RATIO = 3 / 4 // matches 900x1200 flat-lay studio mockups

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
  colorSlug = 'black',
  activeSide,
  onSwitchSide,
  frontLocked,
  backLocked,
  onToggleFrontLock,
  onToggleBackLock,
  layers,
  onRemoveLayer,
  onResetAll,
  onOpenCustomUpload,
  customUploadEnabled,
}: TshirtPreviewCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map())
  const [stageSize, setStageSize] = useState({ width: 450, height: 600 })
  const [loadedTick, setLoadedTick] = useState(0)

  const resolvedShirtSrc =
    mockupUrl && !mockupUrl.includes('images.unsplash.com')
      ? mockupUrl.startsWith('/mockups/')
        ? mockupUrl
        : resolveImageUrl(mockupUrl)
      : `/mockups/tshirts/oversized-${colorSlug}-${activeSide.toLowerCase()}.png`

  const sideLayers = layers.filter((l) => l.side === activeSide)
  const hasFrontDesign = layers.some((l) => l.side === 'FRONT' && l.layerType !== 'ADDON')
  const hasBackDesign = layers.some((l) => l.side === 'BACK' && l.layerType !== 'ADDON')

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const w = Math.max(260, Math.min(520, el.clientWidth))
      const h = Math.round(w / ASPECT_RATIO)
      setStageSize({ width: w, height: h })
    }
    update()
    const obs = new ResizeObserver(update)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    const urls = new Set<string>([resolvedShirtSrc])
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

    // Layer 1: Flat-Lay Studio Garment Photo
    const baseLayer = new Konva.Layer({ listening: false })
    baseLayer.add(
      new Konva.Rect({ x: 0, y: 0, width: W, height: H, fill: '#f3f2ef' })
    )

    const shirtImg = imageCacheRef.current.get(resolvedShirtSrc)
    if (shirtImg) {
      const scale = Math.min(W / shirtImg.width, H / shirtImg.height)
      const drawW = shirtImg.width * scale
      const drawH = shirtImg.height * scale
      baseLayer.add(
        new Konva.Image({
          image: shirtImg,
          x: (W - drawW) / 2,
          y: (H - drawH) / 2,
          width: drawW,
          height: drawH,
        })
      )
    }
    stage.add(baseLayer)

    // Layer 2: Fixed, non-draggable artwork snapped proportionally inside designated print area
    const artLayer = new Konva.Layer({ listening: false })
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
      const boxY = layer.normY * H
      const boxW = layer.normWidth * W
      const boxH = layer.normHeight * H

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

      // Proportionally fit artwork inside the designated box without distortion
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
  }, [stageSize, resolvedShirtSrc, sideLayers, loadedTick])

  useEffect(() => {
    return () => {
      stageRef.current?.destroy()
      stageRef.current = null
    }
  }, [])

  const isCurrentLocked = activeSide === 'FRONT' ? frontLocked : backLocked

  return (
    <div className="space-y-4">
      {/* Studio Top Bar: Editorial Side Switch + Upload + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border border-border bg-card p-1">
          {(['FRONT', 'BACK'] as const).map((side) => {
            const active = activeSide === side
            const locked = side === 'FRONT' ? frontLocked : backLocked
            const hasDesign = side === 'FRONT' ? hasFrontDesign : hasBackDesign
            return (
              <button
                key={side}
                type="button"
                onClick={() => onSwitchSide(side)}
                className={`px-5 py-2 text-[11px] font-black uppercase tracking-[0.2em] transition-all inline-flex items-center gap-2 ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{side}</span>
                {locked && <Lock size={11} />}
                {!locked && hasDesign && <Check size={11} />}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          {customUploadEnabled && onOpenCustomUpload && (
            <button
              type="button"
              onClick={onOpenCustomUpload}
              className="inline-flex items-center gap-2 px-4 py-2 border border-border hover:border-primary text-foreground hover:text-primary text-[11px] font-bold uppercase tracking-[0.15em] transition-colors bg-card"
            >
              <Upload size={13} />
              Upload Art
            </button>
          )}
          {layers.length > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-border text-muted-foreground hover:text-destructive hover:border-destructive/50 text-[11px] font-bold uppercase tracking-[0.15em] transition-colors bg-card"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Studio Garment Stage */}
      <div className="relative bg-[#f3f2ef] border border-border/60 overflow-hidden flex items-center justify-center">
        <div
          ref={containerRef}
          className="w-full max-w-[480px] aspect-[3/4] select-none"
        />

        {/* Subtle Side Status Pill */}
        <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md text-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] flex items-center gap-2">
          <span>{activeSide} View</span>
          {isCurrentLocked && (
            <span className="text-primary inline-flex items-center gap-1">
              · <Lock size={10} /> Locked
            </span>
          )}
        </div>
      </div>

      {/* Front/Back Save & Lock Workflow Bar */}
      <div className="bg-card border border-border/70 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-[11px] font-black uppercase tracking-[0.15em] text-foreground">
            {activeSide === 'FRONT'
              ? hasFrontDesign
                ? frontLocked
                  ? 'Front Design Saved & Locked'
                  : 'Front Design Ready'
                : 'Select a design below to place on Front'
              : hasBackDesign
              ? backLocked
                ? 'Back Design Saved & Locked'
                : 'Back Design Ready'
              : 'Select a design below to place on Back'}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {activeSide === 'FRONT' && hasFrontDesign && !frontLocked
              ? 'Save & lock Front to add a Back design (+₹100), or add straight to cart (₹899).'
              : activeSide === 'FRONT' && frontLocked
              ? 'Front is locked. Switch to Back to customize the back, or unlock to edit Front.'
              : '1-side print is ₹899 · Adding both Front & Back is ₹999.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeSide === 'FRONT' && hasFrontDesign && (
            <button
              type="button"
              onClick={() => {
                if (!frontLocked) {
                  onToggleFrontLock()
                  onSwitchSide('BACK')
                } else {
                  onToggleFrontLock()
                }
              }}
              className={`px-4 py-2 text-[10px] font-black uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-all ${
                frontLocked
                  ? 'border border-border text-foreground hover:border-primary'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {frontLocked ? (
                <>
                  <Unlock size={12} /> Unlock Front
                </>
              ) : (
                <>
                  <Lock size={12} /> Save Front &amp; Add Back
                </>
              )}
            </button>
          )}

          {activeSide === 'BACK' && hasBackDesign && (
            <button
              type="button"
              onClick={onToggleBackLock}
              className={`px-4 py-2 text-[10px] font-black uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-all ${
                backLocked
                  ? 'border border-border text-foreground hover:border-primary'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {backLocked ? (
                <>
                  <Unlock size={12} /> Unlock Back
                </>
              ) : (
                <>
                  <Lock size={12} /> Save &amp; Lock Back
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Applied Artwork Summary Pills */}
      {layers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {layers.map((layer) => (
            <div
              key={layer.uid}
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-border bg-card text-xs"
            >
              <span className="text-[9px] font-black uppercase tracking-widest text-primary">
                {layer.side}
              </span>
              <span className="font-semibold max-w-[160px] truncate text-foreground">
                {layer.title}
              </span>
              <button
                type="button"
                aria-label={`Remove ${layer.title}`}
                onClick={() => onRemoveLayer(layer.uid)}
                className="p-0.5 text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
