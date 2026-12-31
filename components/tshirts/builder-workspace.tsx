'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { useAppDispatch } from '@/lib/store/hooks'
import { addToCart } from '@/lib/store/slices/cart-slice'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { TshirtPreviewCanvas } from './tshirt-preview-canvas'
import { VariantSelector } from './variant-selector'
import { DesignBrowser } from './design-browser'
import { AddonRecommendations } from './addon-recommendations'
import { CustomUploadModal } from './custom-upload-modal'
import { StickyPurchaseBar } from './sticky-purchase-bar'
import type {
  BuilderAddon,
  BuilderColor,
  BuilderDesign,
  BuilderProduct,
  BuilderSize,
  CanvasLayer,
  CustomUploadResponse,
  DesignCategoryNode,
  DesignTag,
  PrintZone,
  QuoteResult,
} from './types'

function getOrCreateGuestToken(): string {
  if (typeof window === 'undefined') return 'ssr-guest'
  let token = localStorage.getItem('crazzzy_builder_guest_token')
  if (!token) {
    token = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem('crazzzy_builder_guest_token', token)
  }
  return token
}

export function BuilderWorkspace() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const [guestToken] = useState<string>(() => getOrCreateGuestToken())

  // Bootstrap state
  const [loading, setLoading] = useState(true)
  const [products, setProducts] = useState<BuilderProduct[]>([])
  const [colors, setColors] = useState<BuilderColor[]>([])
  const [sizes, setSizes] = useState<BuilderSize[]>([])
  const [allPrintZones, setAllPrintZones] = useState<PrintZone[]>([])
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null)
  const [selectedColorId, setSelectedColorId] = useState<number | null>(null)
  const [selectedSizeId, setSelectedSizeId] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(1)

  // Preview & Layers state
  const [activeSide, setActiveSide] = useState<'FRONT' | 'BACK'>('FRONT')
  const [activePlacementKey, setActivePlacementKey] = useState<string>('front_centre')
  const [layers, setLayers] = useState<CanvasLayer[]>([])
  const [selectedLayerUid, setSelectedLayerUid] = useState<string | null>(null)
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false)

  // Catalog Browser state
  const [categoryTree, setCategoryTree] = useState<DesignCategoryNode[]>([])
  const [tags, setTags] = useState<DesignTag[]>([])
  const [designs, setDesigns] = useState<BuilderDesign[]>([])
  const [loadingDesigns, setLoadingDesigns] = useState(false)
  const [designPage, setDesignPage] = useState(1)
  const [designTotalPages, setDesignTotalPages] = useState(1)
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null)
  const [selectedTagSlug, setSelectedTagSlug] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('recommended')

  // Add-ons, Quote, Modals
  const [addons, setAddons] = useState<BuilderAddon[]>([])
  const [quote, setQuote] = useState<QuoteResult | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [addingToCart, setAddingToCart] = useState(false)
  const [customUploadOpen, setCustomUploadOpen] = useState(false)
  const [replacePrompt, setReplacePrompt] = useState<{
    pendingDesign: BuilderDesign
    conflictingLayers: CanvasLayer[]
    reason: string
  } | null>(null)

  // 1. Initial Bootstrap
  useEffect(() => {
    let active = true
    async function loadBootstrap() {
      try {
        setLoading(true)
        const [bootRes, catRes] = await Promise.all([
          api.get<any>('/builder/bootstrap'),
          api.get<any>('/builder/categories'),
        ])
        if (!active) return
        const boot = bootRes.data
        setProducts(boot.products || [])
        setColors(boot.colors || [])
        setSizes(boot.sizes || [])
        setAllPrintZones(boot.printZones || [])

        if (boot.products?.length > 0) {
          const firstProd: BuilderProduct = boot.products[0]
          setSelectedProductId(firstProd.id)
          const firstVariant = firstProd.variants.find((v) => v.isActive && v.stock > 0) || firstProd.variants[0]
          if (firstVariant) {
            setSelectedColorId(firstVariant.colorId)
            setSelectedSizeId(firstVariant.sizeId)
          } else {
            if (boot.colors?.length) setSelectedColorId(boot.colors[0].id)
            if (boot.sizes?.length) setSelectedSizeId(boot.sizes[0].id)
          }
        }
        setCategoryTree(catRes.data?.tree || [])
        setTags(catRes.data?.tags || [])
      } catch (err: any) {
        toast.error(err.message || 'Failed to load T-shirt builder')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadBootstrap()
    return () => {
      active = false
    }
  }, [])

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  )

  const activeColor = useMemo(
    () => colors.find((c) => c.id === selectedColorId) || null,
    [colors, selectedColorId]
  )

  // Resolve active print zones for product + size
  const activePrintZones = useMemo(() => {
    const byKey = new Map<string, PrintZone & { _score: number }>()
    for (const z of allPrintZones as any[]) {
      if (z.productId && z.productId !== activeProduct?.id) continue
      if (z.sizeId && z.sizeId !== selectedSizeId) continue
      const score = (z.productId ? 2 : 0) + (z.sizeId ? 1 : 0)
      const prev = byKey.get(z.placementKey)
      if (!prev || score > prev._score) {
        byKey.set(z.placementKey, { ...z, _score: score })
      }
    }
    return Array.from(byKey.values())
  }, [allPrintZones, activeProduct?.id, selectedSizeId])

  const activeMockupUrl = useMemo(() => {
    if (!activeProduct || !selectedColorId) return null
    const match = activeProduct.mockups.find(
      (m) => m.colorId === selectedColorId && m.side === activeSide
    )
    return match?.imageUrl || activeProduct.imageUrl || null
  }, [activeProduct, selectedColorId, activeSide])

  // Keep placementKey synced with activeSide
  const handleSwitchSide = useCallback(
    (side: 'FRONT' | 'BACK') => {
      setActiveSide(side)
      const sideZones = activePrintZones.filter((z) => z.side === side)
      if (sideZones.length > 0 && !sideZones.some((z) => z.placementKey === activePlacementKey)) {
        setActivePlacementKey(sideZones[0].placementKey)
      }
    },
    [activePrintZones, activePlacementKey]
  )

  // 2. Fetch Designs on filter/pagination change
  useEffect(() => {
    let active = true
    async function loadDesigns() {
      setLoadingDesigns(true)
      try {
        const params = new URLSearchParams({
          page: String(designPage),
          limit: '12',
          sort: sortBy,
        })
        if (selectedCategorySlug) params.set('category', selectedCategorySlug)
        if (selectedTagSlug) params.set('tag', selectedTagSlug)
        if (searchQuery.trim()) params.set('search', searchQuery.trim())
        if (selectedColorId) params.set('colorId', String(selectedColorId))
        if (selectedSizeId) params.set('sizeId', String(selectedSizeId))

        const res = await api.get<any>(`/builder/designs?${params.toString()}`)
        if (!active) return
        setDesigns(res.data || [])
        setDesignTotalPages(res.meta?.totalPages || 1)
      } catch (err: any) {
        toast.error(err.message || 'Failed to load designs')
      } finally {
        if (active) setLoadingDesigns(false)
      }
    }
    loadDesigns()
    return () => {
      active = false
    }
  }, [designPage, sortBy, selectedCategorySlug, selectedTagSlug, searchQuery, selectedColorId, selectedSizeId])

  // 3. Fetch Add-on Recommendations based on selected designs, product, color, size
  useEffect(() => {
    if (!activeProduct) return
    let active = true
    async function loadAddons() {
      try {
        const designIds = layers
          .filter((l) => l.layerType === 'DESIGN' && l.designId)
          .map((l) => l.designId)
          .join(',')
        const params = new URLSearchParams({ productId: String(activeProduct!.id) })
        if (selectedColorId) params.set('colorId', String(selectedColorId))
        if (selectedSizeId) params.set('sizeId', String(selectedSizeId))
        if (designIds) params.set('designIds', designIds)

        const res = await api.get<any>(`/builder/addons/recommendations?${params.toString()}`)
        if (active) setAddons(res.data || [])
      } catch {
        // Non-blocking
      }
    }
    loadAddons()
  }, [activeProduct, selectedColorId, selectedSizeId, layers])

  // 4. Authoritative Backend Quote whenever configuration changes
  useEffect(() => {
    if (!activeProduct || !selectedColorId || !selectedSizeId || layers.length === 0) {
      if (activeProduct && selectedColorId && selectedSizeId) {
        const variant = activeProduct.variants.find(
          (v) => v.colorId === selectedColorId && v.sizeId === selectedSizeId
        )
        const base = activeProduct.basePrice + (variant?.additionalPrice || 0)
        setQuote({
          unitPrice: base,
          quantity,
          lineTotal: base * quantity,
          basePrice: activeProduct.basePrice,
          variantDelta: variant?.additionalPrice || 0,
          designsTotal: 0,
          placementFeesTotal: 0,
          addonsTotal: 0,
          customUploadsTotal: 0,
          breakdown: [{ label: activeProduct.title, type: 'BASE', amount: base }],
        })
      }
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      setQuoting(true)
      try {
        const res = await api.post<any>(
          '/builder/quote',
          {
            productId: activeProduct.id,
            colorId: selectedColorId,
            sizeId: selectedSizeId,
            quantity,
            disclaimerAccepted: true,
            layers: layers.map((l) => ({
              layerType: l.layerType,
              designId: l.designId,
              addonId: l.addonId,
              customUploadId: l.customUploadId,
              placementKey: l.placementKey,
              side: l.side,
              normX: l.normX,
              normY: l.normY,
              normWidth: l.normWidth,
              normHeight: l.normHeight,
              rotationDeg: l.rotationDeg,
            })),
          },
          { headers: { 'x-guest-token': guestToken } }
        )
        if (!cancelled) setQuote(res.data)
      } catch (err: any) {
        if (!cancelled) {
          toast.error(err.message || 'Configuration validation notice')
        }
      } finally {
        if (!cancelled) setQuoting(false)
      }
    }, 200)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [activeProduct, selectedColorId, selectedSizeId, quantity, layers, guestToken])

  // Apply a Design with explicit limit/replacement handling (never silently overwrite!)
  const handleSelectDesign = (design: BuilderDesign) => {
    if (!activeProduct) return
    const cfg = activeProduct.config
    if (!cfg.mainDesignEnabled) {
      toast.error('Pre-made designs are currently disabled for this product.')
      return
    }

    const zone =
      activePrintZones.find((z) => z.placementKey === activePlacementKey && z.side === activeSide) ||
      activePrintZones.find((z) => z.side === activeSide)

    if (!zone) {
      toast.error(`No print zone available on ${activeSide} side.`)
      return
    }

    if (
      design.compatibility?.allowedSides?.length &&
      !design.compatibility.allowedSides.includes(activeSide)
    ) {
      toast.error(`"${design.title}" is only compatible with ${design.compatibility.allowedSides.join('/')} side.`)
      return
    }

    if (!cfg.allowDuplicateDesign && layers.some((l) => l.designId === design.id)) {
      toast.info('This design is already applied on your T-shirt.')
      return
    }

    if (layers.length >= cfg.maxTotalLayers) {
      setReplacePrompt({
        pendingDesign: design,
        conflictingLayers: layers,
        reason: `Maximum of ${cfg.maxTotalLayers} artwork layers reached. Choose a layer to replace:`,
      })
      return
    }

    const mainOnSide = layers.filter(
      (l) => l.side === activeSide && (l.layerType === 'DESIGN' || l.layerType === 'CUSTOM_UPLOAD')
    )
    const maxSide = activeSide === 'FRONT' ? cfg.maxFrontLayers : cfg.maxBackLayers
    if (mainOnSide.length >= maxSide) {
      setReplacePrompt({
        pendingDesign: design,
        conflictingLayers: mainOnSide,
        reason: `${activeSide} side allows up to ${maxSide} main artwork(s). Replace one below or remove an existing design:`,
      })
      return
    }

    const sameZone = layers.filter((l) => l.placementKey === zone.placementKey)
    if (!cfg.allowSameZoneMultiple && sameZone.length > 0) {
      setReplacePrompt({
        pendingDesign: design,
        conflictingLayers: sameZone,
        reason: `"${zone.name}" already has an artwork applied. Would you like to replace it?`,
      })
      return
    }

    const newLayer: CanvasLayer = {
      uid: `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      layerType: 'DESIGN',
      title: design.title,
      previewUrl: design.previewUrl || design.thumbnailUrl || '',
      designId: design.id,
      placementKey: zone.placementKey,
      side: zone.side,
      normX: zone.normX,
      normY: zone.normY,
      normWidth: zone.normWidth,
      normHeight: zone.normHeight,
      rotationDeg: zone.defaultRotation || 0,
      price: design.pricingMode === 'FIXED' ? design.extraPrice : 0,
    }
    setLayers((prev) => [...prev, newLayer])
    setSelectedLayerUid(newLayer.uid)
  }

  const handleConfirmReplace = (targetUid: string) => {
    if (!replacePrompt) return
    const target = layers.find((l) => l.uid === targetUid)
    const zone =
      activePrintZones.find((z) => z.placementKey === (target?.placementKey || activePlacementKey)) ||
      activePrintZones.find((z) => z.side === activeSide)
    if (!zone) return

    const replacement: CanvasLayer = {
      uid: `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      layerType: 'DESIGN',
      title: replacePrompt.pendingDesign.title,
      previewUrl: replacePrompt.pendingDesign.previewUrl || replacePrompt.pendingDesign.thumbnailUrl || '',
      designId: replacePrompt.pendingDesign.id,
      placementKey: zone.placementKey,
      side: zone.side,
      normX: zone.normX,
      normY: zone.normY,
      normWidth: zone.normWidth,
      normHeight: zone.normHeight,
      rotationDeg: zone.defaultRotation || 0,
    }

    setLayers((prev) => prev.map((l) => (l.uid === targetUid ? replacement : l)))
    setSelectedLayerUid(replacement.uid)
    setReplacePrompt(null)
  }

  const handleToggleAddon = (addon: BuilderAddon) => {
    const existing = layers.find((l) => l.layerType === 'ADDON' && l.addonId === addon.id)
    if (existing) {
      setLayers((prev) => prev.filter((l) => l.uid !== existing.uid))
      if (selectedLayerUid === existing.uid) setSelectedLayerUid(null)
      return
    }

    const zone = activePrintZones.find((z) => z.placementKey === addon.defaultPlacementKey)
    if (!zone) {
      toast.error(`Placement "${addon.defaultPlacementKey}" is not configured for this size.`)
      return
    }

    if (activeProduct && layers.length >= activeProduct.config.maxTotalLayers) {
      toast.error(`Maximum ${activeProduct.config.maxTotalLayers} layers reached. Remove an item first.`)
      return
    }

    const newLayer: CanvasLayer = {
      uid: `addon_${Date.now()}_${addon.id}`,
      layerType: 'ADDON',
      title: addon.name,
      previewUrl: addon.previewUrl || '',
      addonId: addon.id,
      placementKey: zone.placementKey,
      side: zone.side,
      normX: zone.normX,
      normY: zone.normY,
      normWidth: zone.normWidth,
      normHeight: zone.normHeight,
      rotationDeg: zone.defaultRotation || 0,
      price: addon.price,
    }

    setLayers((prev) => [...prev, newLayer])
    setActiveSide(zone.side === 'BACK' ? 'BACK' : 'FRONT')
    setActivePlacementKey(zone.placementKey)
    setSelectedLayerUid(newLayer.uid)
  }

  const handleApplyCustomUpload = (
    upload: CustomUploadResponse,
    placementKey: string,
    accepted: boolean
  ) => {
    const zone = activePrintZones.find((z) => z.placementKey === placementKey)
    if (!zone) {
      toast.error('Target print zone not found.')
      return
    }
    setDisclaimerAccepted(accepted)

    // Compute proportional fit inside normalized zone rectangle
    const zoneAspect = zone.maxWidthInches / zone.maxHeightInches
    const imgAspect = upload.aspectRatio || 1
    let fitNormW = zone.normWidth
    let fitNormH = zone.normHeight
    if (imgAspect > zoneAspect) {
      fitNormH = zone.normHeight * (zoneAspect / imgAspect)
    } else {
      fitNormW = zone.normWidth * (imgAspect / zoneAspect)
    }
    const fitX = zone.normX + (zone.normWidth - fitNormW) / 2
    const fitY = zone.normY + (zone.normHeight - fitNormH) / 2

    const customLayer: CanvasLayer = {
      uid: `custom_${Date.now()}`,
      layerType: 'CUSTOM_UPLOAD',
      title: upload.originalFilename,
      previewUrl: upload.previewUrl,
      customUploadId: upload.id,
      placementKey: zone.placementKey,
      side: zone.side,
      normX: Number(fitX.toFixed(4)),
      normY: Number(fitY.toFixed(4)),
      normWidth: Number(fitNormW.toFixed(4)),
      normHeight: Number(fitNormH.toFixed(4)),
      rotationDeg: 0,
      aspectRatio: upload.aspectRatio,
      warnings: upload.warnings,
    }

    // Replace existing item in same zone if !allowSameZoneMultiple, else append
    setLayers((prev) => {
      if (activeProduct && !activeProduct.config.allowSameZoneMultiple) {
        return [...prev.filter((l) => l.placementKey !== zone.placementKey), customLayer]
      }
      return [...prev, customLayer]
    })
    setActiveSide(zone.side === 'BACK' ? 'BACK' : 'FRONT')
    setActivePlacementKey(zone.placementKey)
    setSelectedLayerUid(customLayer.uid)
  }

  const handleAddToCart = async () => {
    if (!activeProduct || !selectedColorId || !selectedSizeId) return
    if (layers.length === 0) {
      toast.error('Please select a design or upload artwork first.')
      return
    }

    const hasCustom = layers.some((l) => l.layerType === 'CUSTOM_UPLOAD')
    if (hasCustom && !disclaimerAccepted) {
      toast.error('Please acknowledge the custom artwork disclaimer before ordering.')
      return
    }

    setAddingToCart(true)
    try {
      const frontMockup = activeProduct.mockups.find(
        (m) => m.colorId === selectedColorId && m.side === 'FRONT'
      )?.imageUrl
      const backMockup = activeProduct.mockups.find(
        (m) => m.colorId === selectedColorId && m.side === 'BACK'
      )?.imageUrl

      const res = await api.post<any>(
        '/builder/configurations',
        {
          productId: activeProduct.id,
          colorId: selectedColorId,
          sizeId: selectedSizeId,
          quantity,
          disclaimerAccepted,
          frontPreviewUrl: frontMockup || activeProduct.imageUrl,
          backPreviewUrl: backMockup || activeProduct.imageUrl,
          layers: layers.map((l) => ({
            layerType: l.layerType,
            designId: l.designId,
            addonId: l.addonId,
            customUploadId: l.customUploadId,
            placementKey: l.placementKey,
            side: l.side,
            normX: l.normX,
            normY: l.normY,
            normWidth: l.normWidth,
            normHeight: l.normHeight,
            rotationDeg: l.rotationDeg,
          })),
        },
        { headers: { 'x-guest-token': guestToken } }
      )

      const saved = res.data
      dispatch(
        addToCart({
          productId: String(saved.productId),
          configurationId: saved.configurationId,
          name: saved.productTitle,
          variantName: `${saved.color.name} · ${saved.size.name}`,
          customizationSummary: `${saved.color.name} · ${saved.size.name} · ${layers.length} print(s)`,
          customizationLayers: layers.map((l) => ({
            label: l.title,
            side: l.side,
            placementKey: l.placementKey,
            thumbnailUrl: l.previewUrl,
          })),
          image: frontMockup || activeProduct.imageUrl || undefined,
          price: Number(saved.unitPrice),
          quantity,
          slug: saved.productSlug,
        })
      )

      toast.success('Custom T-shirt added to cart!', {
        action: {
          label: 'View Cart',
          onClick: () => router.push('/cart'),
        },
      })
    } catch (err: any) {
      toast.error(err.message || 'Could not add custom T-shirt to cart')
    } finally {
      setAddingToCart(false)
    }
  }

  const appliedDesignIds = useMemo(
    () => new Set(layers.map((l) => l.designId).filter((id): id is number => Boolean(id))),
    [layers]
  )

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 size={32} className="animate-spin text-primary" />
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Loading Custom T-Shirt Studio...
        </p>
      </div>
    )
  }

  if (!activeProduct) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-black uppercase">T-Shirt Studio Coming Soon</h1>
        <p className="text-sm text-muted-foreground">
          No customizable T-shirt products are active right now.
        </p>
        <Link href="/shop" className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg text-xs font-bold uppercase">
          Explore Store
        </Link>
      </div>
    )
  }

  const activeVariant = activeProduct.variants.find(
    (v) => v.colorId === selectedColorId && v.sizeId === selectedSizeId
  )
  const canAdd = Boolean(activeVariant && activeVariant.stock >= quantity && layers.length > 0)
  const disabledReason = !activeVariant || activeVariant.stock < quantity
    ? 'Selected size/color unavailable'
    : layers.length === 0
    ? 'Pick a design or upload artwork'
    : undefined

  return (
    <div className="min-h-screen flex flex-col">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-primary">
              Crazzzy Studio
            </p>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-foreground">
              {activeProduct.title}
            </h1>
          </div>

          {products.length > 1 && (
            <select
              value={activeProduct.id}
              onChange={(e) => {
                setSelectedProductId(Number(e.target.value))
                setLayers([])
              }}
              className="px-3 py-2 rounded-lg bg-card border border-border text-xs font-bold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (₹{p.basePrice})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Main Studio Grid: Preview + Right Controls (Mobile: Preview First -> Size/Color -> Categories) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Center/Left: Interactive Konva T-Shirt Preview */}
          <div className="lg:col-span-8 space-y-4">
            <TshirtPreviewCanvas
              mockupUrl={activeMockupUrl}
              garmentHexColor={activeColor?.hexCode || '#141414'}
              activeSide={activeSide}
              onSwitchSide={handleSwitchSide}
              layers={layers}
              selectedLayerUid={selectedLayerUid}
              onSelectLayer={setSelectedLayerUid}
              onUpdateLayer={(uid, patch) =>
                setLayers((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)))
              }
              onRemoveLayer={(uid) => {
                setLayers((prev) => prev.filter((l) => l.uid !== uid))
                if (selectedLayerUid === uid) setSelectedLayerUid(null)
              }}
              onResetAll={() => {
                setLayers([])
                setSelectedLayerUid(null)
                setDisclaimerAccepted(false)
              }}
              onOpenCustomUpload={() => setCustomUploadOpen(true)}
              customUploadEnabled={activeProduct.config.customUploadEnabled}
              printZones={activePrintZones}
              activePlacementKey={activePlacementKey}
              onSelectPlacementKey={setActivePlacementKey}
            />

            {/* Below Preview: Sleeves, Logos & Add-on Recommendations (as discussed!) */}
            {activeProduct.config.addonsEnabled && (
              <AddonRecommendations
                addons={addons}
                appliedLayers={layers}
                onToggleAddon={handleToggleAddon}
              />
            )}
          </div>

          {/* Right: Sizes, Colors, Quantity & Active Tips */}
          <div className="lg:col-span-4 space-y-4">
            <VariantSelector
              colors={colors}
              sizes={sizes}
              variants={activeProduct.variants}
              selectedColorId={selectedColorId}
              selectedSizeId={selectedSizeId}
              quantity={quantity}
              onSelectColor={setSelectedColorId}
              onSelectSize={setSelectedSizeId}
              onChangeQuantity={setQuantity}
              activePrintZones={activePrintZones}
            />

            {layers.some((l) => l.layerType === 'CUSTOM_UPLOAD') && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-xs flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={15} />
                <span>Custom artwork applied & disclaimer acknowledged.</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom: Categories, Search, Filters & Design Cards */}
        <DesignBrowser
          categoryTree={categoryTree}
          tags={tags}
          designs={designs}
          loadingDesigns={loadingDesigns}
          page={designPage}
          totalPages={designTotalPages}
          selectedCategorySlug={selectedCategorySlug}
          selectedTagSlug={selectedTagSlug}
          searchQuery={searchQuery}
          sortBy={sortBy}
          appliedDesignIds={appliedDesignIds}
          onSelectCategory={(slug) => {
            setSelectedCategorySlug(slug)
            setDesignPage(1)
          }}
          onSelectTag={(slug) => {
            setSelectedTagSlug(slug)
            setDesignPage(1)
          }}
          onSearchChange={(q) => {
            setSearchQuery(q)
            setDesignPage(1)
          }}
          onSortChange={(s) => {
            setSortBy(s)
            setDesignPage(1)
          }}
          onPageChange={setDesignPage}
          onSelectDesign={handleSelectDesign}
        />
      </div>

      {/* Sticky Bottom Purchase Bar */}
      <StickyPurchaseBar
        quote={quote}
        quoting={quoting}
        adding={addingToCart}
        disabled={!canAdd}
        disabledReason={disabledReason}
        onAddToCart={handleAddToCart}
      />

      {/* Custom Upload Modal */}
      <CustomUploadModal
        open={customUploadOpen}
        onOpenChange={setCustomUploadOpen}
        productId={activeProduct.id}
        colorId={selectedColorId}
        sizeId={selectedSizeId}
        printZones={activePrintZones}
        defaultPlacementKey={activePlacementKey}
        config={activeProduct.config}
        guestToken={guestToken}
        onApplyUpload={handleApplyCustomUpload}
      />

      {/* Explicit Design Replacement Dialog (never silent overwrite!) */}
      <Dialog open={Boolean(replacePrompt)} onOpenChange={(o) => !o && setReplacePrompt(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm font-black uppercase">
              <AlertTriangle size={16} className="text-amber-500" />
              Design Limit Reached
            </DialogTitle>
          </DialogHeader>
          {replacePrompt && (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">{replacePrompt.reason}</p>
              <div className="space-y-2">
                {replacePrompt.conflictingLayers.map((cl) => (
                  <button
                    key={cl.uid}
                    type="button"
                    onClick={() => handleConfirmReplace(cl.uid)}
                    className="w-full p-3 rounded-lg border border-border hover:border-primary bg-muted/30 text-left text-xs flex items-center justify-between"
                  >
                    <span>
                      Replace <strong>{cl.title}</strong> ({cl.side})
                    </span>
                    <span className="text-primary font-bold uppercase text-[10px]">Replace</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setReplacePrompt(null)}
                className="w-full py-2 rounded-lg border border-border text-xs font-bold"
              >
                Keep Existing
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
