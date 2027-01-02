'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Loader2, CheckCircle2, PlusCircle, ShoppingBag, RotateCcw, Sparkles, Upload, Type, Maximize2, ArrowDown } from 'lucide-react'
import { api } from '@/lib/api-client'
import { useAppDispatch } from '@/lib/store/hooks'
import { addToCart, updateCartItemConfig } from '@/lib/store/slices/cart-slice'
import { toast } from 'sonner'
import { TshirtPreviewCanvas } from './tshirt-preview-canvas'
import { VariantSelector } from './variant-selector'
import { DesignBrowser } from './design-browser'
import { AddonRecommendations, type AddonSlotKey } from './addon-recommendations'
import { CustomUploadModal } from './custom-upload-modal'
import { CustomTextModal, type TextPlacementKey } from './custom-text-modal'
import { CustomTshirtPreviewModal } from './custom-design-preview'
import { TshirtFocusEditorModal } from './focus-editor-modal'
import { StickyPurchaseBar } from './sticky-purchase-bar'
import { buildCustomTextSvgDataUrl } from './text-render'
import type {
  BuilderAddon,
  BuilderColor,
  BuilderDesign,
  BuilderProduct,
  BuilderSize,
  CanvasLayer,
  CustomTextSpec,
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
  const searchParams = useSearchParams()
  const initialProductParam = searchParams.get('product')
  const initialConfigParam = searchParams.get('config')
  const dispatch = useAppDispatch()
  const [guestToken] = useState<string>(() => getOrCreateGuestToken())
  const [loadedFromConfigId, setLoadedFromConfigId] = useState<string | null>(null)
  const [lastAddedCount, setLastAddedCount] = useState(0)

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

  // Preview & Layers
  const [activeSide, setActiveSide] = useState<'FRONT' | 'BACK'>('FRONT')
  const [layers, setLayers] = useState<CanvasLayer[]>([])
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false)

  // Catalog Browser state
  const [categoryTree, setCategoryTree] = useState<DesignCategoryNode[]>([])
  const [globalTags, setGlobalTags] = useState<DesignTag[]>([])
  const [scopedTags, setScopedTags] = useState<DesignTag[]>([])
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
  const [addonsOpen, setAddonsOpen] = useState(false)
  const [quote, setQuote] = useState<QuoteResult | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [addingToCart, setAddingToCart] = useState(false)
  const [customUploadOpen, setCustomUploadOpen] = useState(false)
  const [customTextOpen, setCustomTextOpen] = useState(false)
  const [zoomPreviewOpen, setZoomPreviewOpen] = useState(false)
  const [focusEditorOpen, setFocusEditorOpen] = useState(false)
  const [selectedLayerUid, setSelectedLayerUid] = useState<string | null>(null)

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
        const bootProducts: BuilderProduct[] = boot.products || []
        setProducts(bootProducts)
        setColors(boot.colors || [])
        setSizes(boot.sizes || [])
        setAllPrintZones(boot.printZones || [])

        if (bootProducts.length > 0) {
          const matchedProd =
            (initialProductParam &&
              bootProducts.find(
                (p) => p.slug === initialProductParam || String(p.id) === initialProductParam
              )) ||
            bootProducts.find((p) => p.slug === 'oversized-custom-tee') ||
            bootProducts[0]
          setSelectedProductId(matchedProd.id)
          const firstVariant =
            matchedProd.variants.find((v) => v.isActive && v.stock > 0) || matchedProd.variants[0]
          if (firstVariant) {
            setSelectedColorId(firstVariant.colorId)
            setSelectedSizeId(firstVariant.sizeId)
          } else {
            if (boot.colors?.length) setSelectedColorId(boot.colors[0].id)
            if (boot.sizes?.length) setSelectedSizeId(boot.sizes[0].id)
          }
        }
        setCategoryTree(catRes.data?.tree || [])
        setGlobalTags(catRes.data?.tags || [])

        // Restore saved cart configuration if ?config=<uuid>
        if (initialConfigParam) {
          try {
            const cfgRes = await api.get<any>(`/builder/configurations/${initialConfigParam}`, {
              headers: { 'x-guest-token': guestToken },
            })
            if (active && cfgRes?.data) {
              const cfg = cfgRes.data
              setSelectedProductId(cfg.productId)
              setSelectedColorId(cfg.colorId)
              setSelectedSizeId(cfg.sizeId)
              setDisclaimerAccepted(Boolean(cfg.disclaimerAccepted))
              const restoredLayers: CanvasLayer[] = (cfg.layers || []).map((l: any, idx: number) => {
                let previewUrl =
                  l.design?.previewUrl ||
                  l.design?.thumbnailUrl ||
                  l.addon?.previewUrl ||
                  l.customUpload?.previewUrl ||
                  ''
                let title =
                  l.design?.title ||
                  l.addon?.name ||
                  l.customUpload?.originalFilename ||
                  l.layerType
                if (l.layerType === 'CUSTOM_TEXT' && l.metadata) {
                  const rendered = buildCustomTextSvgDataUrl(l.metadata as CustomTextSpec)
                  previewUrl = rendered.dataUrl
                  title = `Text: ${rendered.displayTitle}`
                }
                return {
                  uid: `restored_${l.id || idx}_${Date.now()}`,
                  layerType: l.layerType,
                  title,
                  previewUrl,
                  designId: l.designId || undefined,
                  addonId: l.addonId || undefined,
                  customUploadId: l.customUploadId || undefined,
                  placementKey: l.placementKey,
                  side: l.side,
                  normX: Number(l.normX),
                  normY: Number(l.normY),
                  normWidth: Number(l.normWidth),
                  normHeight: Number(l.normHeight),
                  rotationDeg: Number(l.rotationDeg || 0),
                  price:
                    l.layerType === 'DESIGN' && l.design?.pricingMode === 'FIXED'
                      ? Number(l.design.extraPrice || 0)
                      : l.layerType === 'ADDON' && l.addon
                      ? Number(l.addon.price || 0)
                      : 0,
                  originalFilename: l.customUpload?.originalFilename,
                  metadata: l.metadata || null,
                }
              })
              setLayers(restoredLayers)
              if (restoredLayers.length) setSelectedLayerUid(restoredLayers[0].uid)
              const hasFrontMain = restoredLayers.some((l) => l.side === 'FRONT' && l.layerType !== 'ADDON')
              const hasBackMain = restoredLayers.some((l) => l.side === 'BACK' && l.layerType !== 'ADDON')
              setActiveSide(!hasFrontMain && hasBackMain ? 'BACK' : 'FRONT')
              setLoadedFromConfigId(cfg.id)
            }
          } catch (cfgErr: any) {
            toast.error(cfgErr?.message || 'Could not load saved customization')
          }
        }
      } catch (err: any) {
        toast.error(err.message || 'Failed to load T-shirt studio')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadBootstrap()
    return () => {
      active = false
    }
  }, [initialProductParam, initialConfigParam, guestToken])

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  )

  const activeColor = useMemo(
    () => colors.find((c) => c.id === selectedColorId) || null,
    [colors, selectedColorId]
  )

  // Resolve print zones cleanly behind the scenes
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
    return match?.imageUrl || null
  }, [activeProduct, selectedColorId, activeSide])

  // Re-fit layers cleanly inside new PrintZone whenever fit/size changes
  useEffect(() => {
    if (activePrintZones.length === 0) return
    setLayers((prev) => {
      if (prev.length === 0) return prev
      let changed = false
      const next = prev.map((layer) => {
        const zone = activePrintZones.find((z) => z.placementKey === layer.placementKey)
        if (!zone) return layer
        let w = zone.normWidth
        let h = zone.normHeight
        if (layer.layerType === 'CUSTOM_UPLOAD' && layer.aspectRatio) {
          const zoneAspect = zone.normWidth / Math.max(0.01, zone.normHeight)
          if (layer.aspectRatio > zoneAspect) {
            h = (zone.normWidth / layer.aspectRatio) * (3 / 4)
          } else {
            w = zone.normHeight * layer.aspectRatio * (4 / 3)
          }
          w = Math.min(zone.normWidth, w)
          h = Math.min(zone.normHeight, h)
        }
        const nx = layer.layerType === 'CUSTOM_UPLOAD' ? zone.normX + (zone.normWidth - w) / 2 : zone.normX
        const ny = layer.layerType === 'CUSTOM_UPLOAD' ? zone.normY + (zone.normHeight - h) / 2 : zone.normY
        if (
          Math.abs(layer.normX - nx) < 0.0001 &&
          Math.abs(layer.normY - ny) < 0.0001 &&
          Math.abs(layer.normWidth - w) < 0.0001 &&
          Math.abs(layer.normHeight - h) < 0.0001
        ) {
          return layer
        }
        changed = true
        return { ...layer, normX: nx, normY: ny, normWidth: w, normHeight: h }
      })
      return changed ? next : prev
    })
  }, [activePrintZones])

  // Switch fit cleanly while preserving user's applied artwork!
  const handleSelectProductFit = useCallback(
    (p: BuilderProduct) => {
      if (p.id === activeProduct?.id) return
      setSelectedProductId(p.id)

      // Keep same color if stocked on target product; otherwise pick first stocked color
      const sameColorVariant = p.variants.find(
        (v) => v.colorId === selectedColorId && v.isActive && v.stock > 0
      )
      const nextColorId = sameColorVariant
        ? sameColorVariant.colorId
        : (p.variants.find((v) => v.isActive && v.stock > 0) || p.variants[0])?.colorId ?? null

      // Keep same size if stocked on target color/product; otherwise pick first stocked size
      const sameSizeVariant = p.variants.find(
        (v) => v.colorId === nextColorId && v.sizeId === selectedSizeId && v.isActive && v.stock > 0
      )
      const nextSizeId = sameSizeVariant
        ? sameSizeVariant.sizeId
        : (p.variants.find((v) => v.colorId === nextColorId && v.isActive && v.stock > 0) ||
            p.variants[0])?.sizeId ?? null

      if (nextColorId) setSelectedColorId(nextColorId)
      if (nextSizeId) setSelectedSizeId(nextSizeId)
      if (layers.length > 0 && !sameColorVariant) {
        toast.info(`Switched to ${p.title.replace(' Custom Tee', '')} fit — your applied designs were preserved.`)
      }
    },
    [activeProduct?.id, selectedColorId, selectedSizeId, layers.length]
  )

  // 2. Fetch Designs (with scoped tags)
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
        setScopedTags(res.availableTags || [])
        setDesignTotalPages(res.meta?.totalPages || 0)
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

  // 3. Fetch Add-on Recommendations
  useEffect(() => {
    if (!activeProduct) return
    let active = true
    async function loadAddons() {
      try {
        const designIds = layers
          .filter((l) => l.layerType === 'DESIGN' && l.designId)
          .map((l) => l.designId)
        const params = new URLSearchParams({ productId: String(activeProduct!.id) })
        if (selectedColorId) params.set('colorId', String(selectedColorId))
        if (selectedSizeId) params.set('sizeId', String(selectedSizeId))
        if (designIds.length > 0) params.set('designIds', designIds.join(','))
        const res = await api.get<any>(`/builder/addons/recommendations?${params.toString()}`)
        if (!active) return
        setAddons(res.data || [])
      } catch {
        // Non-blocking
      }
    }
    loadAddons()
  }, [activeProduct, selectedColorId, selectedSizeId, layers])

  // 4. Authoritative Backend Price Quote
  useEffect(() => {
    if (!activeProduct || !selectedColorId || !selectedSizeId) return
    if (layers.length === 0) {
      const base = activeProduct.basePrice * quantity
      setQuote({
        unitPrice: activeProduct.basePrice,
        quantity,
        lineTotal: base,
        basePrice: activeProduct.basePrice,
        variantDelta: 0,
        designsTotal: 0,
        placementFeesTotal: 0,
        addonsTotal: 0,
        customUploadsTotal: 0,
        breakdown: [{ label: activeProduct.title, type: 'BASE', amount: base }],
      })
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
              metadata: l.metadata || undefined,
            })),
          },
          { headers: { 'x-guest-token': guestToken } }
        )
        if (!cancelled) setQuote(res.data)
      } catch (err: any) {
        if (!cancelled) toast.error(err.message || 'Configuration validation notice')
      } finally {
        if (!cancelled) setQuoting(false)
      }
    }, 180)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [activeProduct, selectedColorId, selectedSizeId, quantity, layers, guestToken])

  // Apply or toggle-remove a design directly onto the active side (auto-saved, zero lock clicks!)
  const handleSelectDesign = (design: BuilderDesign) => {
    if (!activeProduct) return

    // Toggle off if already applied on activeSide
    const existingOnSide = layers.find(
      (l) => l.side === activeSide && l.layerType === 'DESIGN' && l.designId === design.id
    )
    if (existingOnSide) {
      setLayers((prev) => prev.filter((l) => l.uid !== existingOnSide.uid))
      return
    }

    const targetKey = activeSide === 'BACK' ? 'back_centre' : 'front_centre'
    const zone =
      activePrintZones.find((z) => z.placementKey === targetKey) ||
      activePrintZones.find((z) => z.side === activeSide)

    if (!zone) {
      toast.error(`Designated ${activeSide.toLowerCase()} print area is unavailable.`)
      return
    }

    if (
      !activeProduct.config.allowDuplicateDesign &&
      layers.some((l) => l.designId === design.id && l.side !== activeSide)
    ) {
      toast.info('This design is already applied on the other side.')
      return
    }

    const nextLayer: CanvasLayer = {
      uid: `main_${activeSide}_${design.id}`,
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

    setLayers((prev) => [
      ...prev.filter(
        (l) =>
          !(
            l.side === activeSide &&
            (l.layerType === 'DESIGN' ||
              (l.layerType === 'CUSTOM_UPLOAD' && l.placementKey !== 'left_chest'))
          )
      ),
      nextLayer,
    ])
    setSelectedLayerUid(nextLayer.uid)
  }

  const handleToggleAddon = (addon: BuilderAddon, slotKey: AddonSlotKey = 'left_chest') => {
    if (slotKey === 'both_sleeves') {
      const alreadyApplied = layers.some(
        (l) =>
          l.layerType === 'ADDON' &&
          l.addonId === addon.id &&
          (l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve')
      )
      if (alreadyApplied) {
        setLayers((prev) =>
          prev.filter(
            (l) =>
              !(
                l.layerType === 'ADDON' &&
                (l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve')
              )
          )
        )
        return
      }

      const leftZone = activePrintZones.find((z) => z.placementKey === 'left_sleeve')
      const rightZone = activePrintZones.find((z) => z.placementKey === 'right_sleeve')
      if (!leftZone && !rightZone) {
        toast.error('Sleeve print zones are not available for this garment.')
        return
      }

      const nextSleeveLayers: CanvasLayer[] = [leftZone, rightZone]
        .filter((z): z is NonNullable<typeof z> => Boolean(z))
        .map((zone) => ({
          uid: `addon_${zone.placementKey}`,
          layerType: 'ADDON',
          title: `${addon.name} (Both Sleeves)`,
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
        }))

      setLayers((prev) => [
        ...prev.filter(
          (l) =>
            !(
              l.layerType === 'ADDON' &&
              (l.placementKey === 'left_sleeve' || l.placementKey === 'right_sleeve')
            )
        ),
        ...nextSleeveLayers,
      ])
      setActiveSide('FRONT')
      return
    }

    // Left Chest Logo ONLY
    const existing = layers.find(
      (l) => l.layerType === 'ADDON' && l.addonId === addon.id && l.placementKey === 'left_chest'
    )
    if (existing) {
      setLayers((prev) => prev.filter((l) => l.uid !== existing.uid))
      return
    }

    const zone = activePrintZones.find((z) => z.placementKey === 'left_chest')
    if (!zone) {
      toast.error('Left Chest Logo zone is not available for this garment.')
      return
    }

    const addonLayer: CanvasLayer = {
      uid: `addon_left_chest`,
      layerType: 'ADDON',
      title: `${addon.name} (Left Chest)`,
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
    setLayers((prev) => [
      ...prev.filter((l) => !(l.layerType === 'ADDON' && l.placementKey === 'left_chest')),
      addonLayer,
    ])
    setActiveSide('FRONT')
  }

  const handleApplyCustomUpload = (
    upload: CustomUploadResponse,
    placementKey?: string,
    acceptedDisclaimer?: boolean
  ) => {
    if (!activeProduct) return
    if (acceptedDisclaimer) setDisclaimerAccepted(true)
    const targetKey =
      placementKey || (activeSide === 'BACK' ? 'back_centre' : 'front_centre')
    const targetSide: 'FRONT' | 'BACK' = targetKey === 'back_centre' ? 'BACK' : 'FRONT'
    const zone =
      activePrintZones.find((z) => z.placementKey === targetKey) ||
      activePrintZones.find((z) => z.side === targetSide)
    if (!zone) return

    const uploadAspect = upload.widthPx / Math.max(1, upload.heightPx)
    const zoneVisualRatio = (zone.normWidth * 3) / (Math.max(0.01, zone.normHeight) * 4)
    let w = zone.normWidth
    let h = zone.normHeight
    if (uploadAspect > zoneVisualRatio) {
      h = (zone.normWidth / uploadAspect) * (3 / 4)
    } else {
      w = zone.normHeight * uploadAspect * (4 / 3)
    }
    w = Math.min(zone.normWidth, w)
    h = Math.min(zone.normHeight, h)

    const customLayer: CanvasLayer = {
      uid: `custom_${targetKey}_${upload.id}`,
      layerType: 'CUSTOM_UPLOAD',
      title:
        targetKey === 'left_chest'
          ? `${upload.originalFilename} (Left Chest)`
          : upload.originalFilename,
      previewUrl: upload.previewUrl,
      customUploadId: upload.id,
      placementKey: zone.placementKey,
      side: zone.side,
      normX: zone.normX + (zone.normWidth - w) / 2,
      normY: zone.normY + (zone.normHeight - h) / 2,
      normWidth: w,
      normHeight: h,
      aspectRatio: uploadAspect,
      rotationDeg: 0,
      price:
        targetKey === 'left_chest'
          ? activeProduct.config.customLogoUploadPrice ?? 70
          : activeProduct.config.customUploadPrice || 0,
      originalFilename: upload.originalFilename,
    }

    setLayers((prev) => {
      if (targetKey === 'left_chest') {
        return [...prev.filter((l) => l.placementKey !== 'left_chest'), customLayer]
      }
      return [
        ...prev.filter(
          (l) =>
            !(
              l.side === targetSide &&
              (l.layerType === 'DESIGN' ||
                (l.layerType === 'CUSTOM_UPLOAD' && l.placementKey !== 'left_chest'))
            )
        ),
        customLayer,
      ]
    })
    setActiveSide(targetSide)
    setSelectedLayerUid(customLayer.uid)
  }

  const handleApplyCustomText = (
    spec: CustomTextSpec,
    placementKey: TextPlacementKey,
    dataUrl: string,
    aspectRatio: number,
    displayTitle: string
  ) => {
    if (!activeProduct) return
    const targetSide: 'FRONT' | 'BACK' = placementKey === 'back_centre' ? 'BACK' : 'FRONT'
    const zone =
      activePrintZones.find((z) => z.placementKey === placementKey) ||
      activePrintZones.find((z) => z.side === targetSide)
    if (!zone) return

    const existingSideTexts = layers.filter(
      (l) => l.layerType === 'CUSTOM_TEXT' && l.placementKey !== 'left_chest' && l.side === targetSide
    )
    if (placementKey !== 'left_chest' && existingSideTexts.length >= 2) {
      toast.info(`Maximum 2 custom text blocks allowed on the ${targetSide.toLowerCase()}. Remove one first.`)
      return
    }

    const zoneVisualRatio = (zone.normWidth * 3) / (Math.max(0.01, zone.normHeight) * 4)
    const defaultFill = spec.mode === 'NAME_NUMBER' ? 0.96 : 0.86
    let w = zone.normWidth * defaultFill
    let h = zone.normHeight * defaultFill
    if (aspectRatio > zoneVisualRatio) {
      h = (w / Math.max(0.1, aspectRatio)) * (3 / 4)
    } else {
      w = h * aspectRatio * (4 / 3)
    }
    w = Math.min(zone.normWidth, w)
    h = Math.min(zone.normHeight, h)

    const hasMainGraphic =
      placementKey !== 'left_chest' &&
      layers.some(
        (l) =>
          l.side === targetSide &&
          (l.layerType === 'DESIGN' ||
            (l.layerType === 'CUSTOM_UPLOAD' && l.placementKey !== 'left_chest'))
      )
    const normX = zone.normX + (zone.normWidth - w) / 2
    const normY = hasMainGraphic
      ? Math.max(zone.normY, zone.normY + zone.normHeight - h - 0.01)
      : spec.mode === 'NAME_NUMBER' && placementKey !== 'left_chest'
      ? zone.normY + 0.01
      : zone.normY + (zone.normHeight - h) / 2

    const textLayer: CanvasLayer = {
      uid: `text_${placementKey}_${Date.now()}`,
      layerType: 'CUSTOM_TEXT',
      title: `Text: ${displayTitle}`,
      previewUrl: dataUrl,
      placementKey: zone.placementKey,
      side: zone.side,
      normX,
      normY,
      normWidth: w,
      normHeight: h,
      aspectRatio,
      rotationDeg: 0,
      price: activeProduct.config.customTextPrice ?? 49,
      metadata: spec as unknown as Record<string, any>,
    }

    setLayers((prev) => {
      if (placementKey === 'left_chest') {
        return [...prev.filter((l) => l.placementKey !== 'left_chest'), textLayer]
      }
      return [...prev, textLayer]
    })
    setActiveSide(targetSide)
    setSelectedLayerUid(textLayer.uid)
  }

  const handleUpdateLayerRect = (
    uid: string,
    normX: number,
    normY: number,
    normWidth: number,
    normHeight: number
  ) => {
    setLayers((prev) =>
      prev.map((l) => (l.uid === uid ? { ...l, normX, normY, normWidth, normHeight } : l))
    )
  }

  const handleMoveLayerPlacement = (
    uid: string,
    targetKey: 'front_centre' | 'back_centre' | 'left_chest'
  ) => {
    const targetLayer = layers.find((l) => l.uid === uid)
    if (!targetLayer || targetLayer.placementKey === targetKey) return
    if (targetLayer.layerType === 'DESIGN' && targetKey === 'left_chest') return

    const curZone = activePrintZones.find((z) => z.placementKey === targetLayer.placementKey)
    const targetZone = activePrintZones.find((z) => z.placementKey === targetKey)
    if (!targetZone) {
      toast.error('Target placement zone is unavailable for this garment.')
      return
    }

    const targetSide = (targetZone.side === 'BACK' ? 'BACK' : 'FRONT') as 'FRONT' | 'BACK'

    if (targetLayer.layerType === 'CUSTOM_TEXT' && targetKey !== 'left_chest') {
      const existingTextsOnTarget = layers.filter(
        (l) =>
          l.uid !== uid &&
          l.layerType === 'CUSTOM_TEXT' &&
          l.placementKey !== 'left_chest' &&
          l.side === targetSide
      )
      if (existingTextsOnTarget.length >= 2) {
        toast.info(`Maximum 2 text blocks allowed on the ${targetSide.toLowerCase()}.`)
        return
      }
    }

    const visualAspect =
      targetLayer.aspectRatio ||
      (targetLayer.normWidth * 3) / (Math.max(0.01, targetLayer.normHeight) * 4)
    const curFitFactor = curZone
      ? Math.min(
          curZone.normWidth / Math.max(0.01, targetLayer.normWidth),
          curZone.normHeight / Math.max(0.01, targetLayer.normHeight)
        )
      : 1
    const preserveScalePct =
      targetLayer.placementKey !== 'left_chest' && targetKey !== 'left_chest' && curZone
        ? Math.max(0.25, Math.min(1, 1 / Math.max(0.01, curFitFactor)))
        : targetLayer.layerType === 'CUSTOM_TEXT'
        ? 0.86
        : 1

    const targetVisualRatio = (targetZone.normWidth * 3) / (Math.max(0.01, targetZone.normHeight) * 4)
    let w = targetZone.normWidth * preserveScalePct
    let h = targetZone.normHeight * preserveScalePct
    if (visualAspect > targetVisualRatio) {
      h = (w / Math.max(0.1, visualAspect)) * (3 / 4)
    } else {
      w = h * visualAspect * (4 / 3)
    }
    w = Math.min(targetZone.normWidth, w)
    h = Math.min(targetZone.normHeight, h)

    const cleanBaseTitle = targetLayer.originalFilename || targetLayer.title.replace(/\s*\(Left Chest\)$/i, '')
    const updatedLayer: CanvasLayer = {
      ...targetLayer,
      title: targetKey === 'left_chest' && targetLayer.layerType === 'CUSTOM_UPLOAD'
        ? `${cleanBaseTitle} (Left Chest)`
        : cleanBaseTitle,
      placementKey: targetZone.placementKey,
      side: targetSide,
      normX: targetZone.normX + (targetZone.normWidth - w) / 2,
      normY: targetZone.normY + (targetZone.normHeight - h) / 2,
      normWidth: w,
      normHeight: h,
      price:
        targetLayer.layerType === 'CUSTOM_UPLOAD'
          ? targetKey === 'left_chest'
            ? activeProduct?.config.customLogoUploadPrice ?? 70
            : activeProduct?.config.customUploadPrice || 0
          : targetLayer.price,
    }

    setLayers((prev) => {
      const remaining = prev.filter((l) => {
        if (l.uid === uid) return false
        if (targetKey === 'left_chest' && l.placementKey === 'left_chest') return false
        if (
          targetKey !== 'left_chest' &&
          targetLayer.layerType !== 'CUSTOM_TEXT' &&
          l.side === targetSide &&
          (l.layerType === 'DESIGN' ||
            (l.layerType === 'CUSTOM_UPLOAD' && l.placementKey !== 'left_chest'))
        ) {
          return false
        }
        return true
      })
      return [...remaining, updatedLayer]
    })
    setActiveSide(targetSide)
    setSelectedLayerUid(uid)
  }

  const handleAddToCart = async (mode: 'update' | 'new' = 'new'): Promise<boolean> => {
    if (!activeProduct || !selectedColorId || !selectedSizeId) return false
    const hasMain = layers.some(
      (l) =>
        (l.layerType === 'DESIGN' ||
          l.layerType === 'CUSTOM_UPLOAD' ||
          l.layerType === 'CUSTOM_TEXT') &&
        l.placementKey !== 'left_chest'
    )
    if (!hasMain) {
      if (!focusEditorOpen) {
        document.getElementById('artwork-library')?.scrollIntoView({ behavior: 'smooth' })
      }
      toast.info('Add a Front or Back design, upload, or custom text before adding to cart.')
      return false
    }

    const hasCustom = layers.some((l) => l.layerType === 'CUSTOM_UPLOAD')
    if (hasCustom && !disclaimerAccepted) {
      toast.error('Please acknowledge the custom artwork disclaimer.')
      return false
    }

    setAddingToCart(true)
    try {
      const slug = activeColor?.slug || 'black'
      const frontMockup =
        activeProduct.mockups.find(
          (m) => m.colorId === selectedColorId && m.side === 'FRONT' && !m.imageUrl.includes('images.unsplash.com')
        )?.imageUrl || `/mockups/tshirts/oversized-${slug}-front.png`
      const backMockup =
        activeProduct.mockups.find(
          (m) => m.colorId === selectedColorId && m.side === 'BACK' && !m.imageUrl.includes('images.unsplash.com')
        )?.imageUrl || `/mockups/tshirts/oversized-${slug}-back.png`

      const payloadBody = {
        productId: activeProduct.id,
        colorId: selectedColorId,
        sizeId: selectedSizeId,
        quantity,
        disclaimerAccepted,
        frontPreviewUrl: frontMockup,
        backPreviewUrl: backMockup,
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
          metadata: l.metadata || undefined,
        })),
      }

      const isUpdating = mode === 'update' && Boolean(loadedFromConfigId)
      const res = isUpdating
        ? await api.put<any>(`/builder/configurations/${loadedFromConfigId}`, payloadBody, {
            headers: { 'x-guest-token': guestToken },
          })
        : await api.post<any>('/builder/configurations', payloadBody, {
            headers: { 'x-guest-token': guestToken },
          })

      const saved = res.data
      const cartItemPayload = {
        productId: String(saved.productId),
        configurationId: saved.configurationId,
        name: saved.productTitle,
        variantName: `${saved.color.name} · ${saved.size.name}`,
        customizationSummary: `${saved.color.name} · ${saved.size.name} · ${layers.length} print(s)`,
        customizationLayers: layers.map((l) => {
          const spec = quote?.layerPrintSpecs?.find(
            (s) => s.placementKey === l.placementKey && s.side === l.side && s.layerType === l.layerType
          )
          return {
            label: l.title,
            side: l.side,
            placementKey: l.placementKey,
            thumbnailUrl: l.previewUrl,
            previewUrl: l.previewUrl,
            normX: l.normX,
            normY: l.normY,
            normWidth: l.normWidth,
            normHeight: l.normHeight,
            rotationDeg: l.rotationDeg,
            physicalInches: spec
              ? `${spec.physicalWidthInches}" × ${spec.physicalHeightInches}" (${spec.physicalWidthCm} × ${spec.physicalHeightCm} cm)`
              : undefined,
          }
        }),
        image: frontMockup,
        backImage: backMockup,
        price: Number(saved.unitPrice),
        quantity,
        slug: saved.productSlug,
      }

      if (isUpdating) {
        dispatch(updateCartItemConfig(cartItemPayload))
        toast.success('Cart item updated!', {
          action: { label: 'View Cart', onClick: () => router.push('/cart') },
        })
      } else {
        dispatch(addToCart(cartItemPayload))
        setLastAddedCount((c) => c + 1)
        toast.success('Custom T-shirt added to cart!', {
          action: { label: 'View Cart', onClick: () => router.push('/cart') },
        })
      }
      return true
    } catch (err: any) {
      toast.error(err.message || 'Could not save custom T-shirt to cart')
      return false
    } finally {
      setAddingToCart(false)
    }
  }

  // Highlight applied designs on the currently visible side
  const appliedDesignIdsOnSide = useMemo(
    () =>
      new Set(
        layers
          .filter((l) => l.side === activeSide && l.layerType === 'DESIGN' && l.designId)
          .map((l) => l.designId as number)
      ),
    [layers, activeSide]
  )

  const hasTwoMainSides =
    layers.some((l) => l.side === 'FRONT' && l.layerType !== 'ADDON') &&
    layers.some((l) => l.side === 'BACK' && l.layerType !== 'ADDON')

  const hasMainDesign = layers.some(
    (l) =>
      (l.layerType === 'DESIGN' ||
        l.layerType === 'CUSTOM_UPLOAD' ||
        l.layerType === 'CUSTOM_TEXT') &&
      l.placementKey !== 'left_chest'
  )

  const preloadMockupUrls = useMemo(
    () =>
      activeProduct
        ? activeProduct.mockups
            .filter((m) => m.side === activeSide && !m.imageUrl.includes('images.unsplash.com'))
            .map((m) => m.imageUrl)
        : [],
    [activeProduct, activeSide]
  )

  const handleJumpToAddons = useCallback(() => {
    setAddonsOpen(true)
    setTimeout(() => {
      document.getElementById('addons-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)
  }, [])

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 font-[var(--font-body)]">
        <Loader2 size={28} className="animate-spin text-primary" />
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Preparing Studio...
        </p>
      </div>
    )
  }

  if (!activeProduct) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4 font-[var(--font-body)]">
        <h1 className="text-2xl font-black uppercase font-sans">T-Shirt Studio Coming Soon</h1>
        <p className="text-sm text-muted-foreground">
          No customizable T-shirts are active right now.
        </p>
        <Link
          href="/shop"
          className="inline-block px-6 py-3 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest"
        >
          Explore Store
        </Link>
      </div>
    )
  }

  const activeVariant = activeProduct.variants.find(
    (v) => v.colorId === selectedColorId && v.sizeId === selectedSizeId
  )
  const outOfStock = !activeVariant || activeVariant.stock < quantity
  const displayTags = scopedTags.length > 0 ? scopedTags : globalTags
  const activeColorSlug = activeColor?.slug || 'black'
  const currentFrontMockup =
    activeProduct.mockups.find(
      (m) => m.colorId === selectedColorId && m.side === 'FRONT' && !m.imageUrl.includes('images.unsplash.com')
    )?.imageUrl || `/mockups/tshirts/oversized-${activeColorSlug}-front.png`
  const currentBackMockup =
    activeProduct.mockups.find(
      (m) => m.colorId === selectedColorId && m.side === 'BACK' && !m.imageUrl.includes('images.unsplash.com')
    )?.imageUrl || `/mockups/tshirts/oversized-${activeColorSlug}-back.png`

  return (
    <div className="min-h-screen flex flex-col font-[var(--font-body)] overflow-x-clip">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 flex-1">
        {/* Compact Studio Header + Single-Row Fit Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border/60 pb-4">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary block">
              Crazzzy Custom Studio
            </span>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-foreground font-sans">
              {activeProduct.title}
            </h1>
          </div>

          {products.length > 1 && (
            <div className="grid grid-cols-3 sm:flex gap-1.5 sm:gap-2 w-full sm:w-auto">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProductFit(p)}
                  className={`px-2 sm:px-3.5 py-2 border text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap truncate text-center ${
                    p.id === activeProduct.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {p.title.replace(' Custom Tee', '')}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Multi-Tee / Editing Cart Status Banner */}
        {(loadedFromConfigId || lastAddedCount > 0) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-primary/10 border border-primary/30 text-xs">
            <div className="flex items-center gap-2 text-foreground">
              <CheckCircle2 size={15} className="text-primary shrink-0" />
              <span>
                {loadedFromConfigId
                  ? 'Editing a saved Cart item. Update it directly or save as a new T-shirt.'
                  : `Added ${lastAddedCount} custom T-shirt${lastAddedCount > 1 ? 's' : ''} to cart! Each tee stays saved with its own design.`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setLayers([])
                  setActiveSide('FRONT')
                  setDisclaimerAccepted(false)
                  setLoadedFromConfigId(null)
                  setLastAddedCount(0)
                  if (initialConfigParam) router.replace('/tshirts')
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-background border border-border hover:border-primary text-[11px] font-bold uppercase tracking-wider text-foreground"
              >
                {loadedFromConfigId ? <RotateCcw size={12} /> : <PlusCircle size={12} />}
                Design Another Tee
              </button>
              <Link
                href="/cart"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-[11px] font-bold uppercase tracking-wider"
              >
                <ShoppingBag size={12} />
                View Cart
              </Link>
            </div>
          </div>
        )}

        {/* Clean 2-Column Top Product Configurator */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT: Clean Uncluttered Garment Overview + Zoom & Edit Trigger */}
          <div className="md:col-span-5 min-w-0">
            <TshirtPreviewCanvas
              mockupUrl={activeMockupUrl}
              preloadUrls={preloadMockupUrls}
              colorSlug={activeColor?.slug || 'black'}
              activeSide={activeSide}
              onSwitchSide={setActiveSide}
              layers={layers}
              activePrintZones={activePrintZones}
              selectedLayerUid={selectedLayerUid}
              onSelectLayer={setSelectedLayerUid}
              onUpdateLayerRect={handleUpdateLayerRect}
              onMoveLayerPlacement={handleMoveLayerPlacement}
              onRemoveLayer={(uid) => {
                setLayers((prev) => prev.filter((l) => l.uid !== uid))
                if (selectedLayerUid === uid) setSelectedLayerUid(null)
              }}
              onClearSide={(side) =>
                setLayers((prev) => prev.filter((l) => !(l.side === side && l.layerType !== 'ADDON')))
              }
              onResetAll={() => {
                setLayers([])
                setDisclaimerAccepted(false)
                setSelectedLayerUid(null)
                setActiveSide('FRONT')
              }}
              onOpenFocusEditor={() => setFocusEditorOpen(true)}
              onOpenZoomModal={() => setZoomPreviewOpen(true)}
              showResizeControls={false}
              showActionStrip={false}
              customUploadEnabled={Boolean(activeProduct.config.customUploadEnabled)}
            />
          </div>

          {/* RIGHT: Clean Variant Selector + Custom Creation Tools */}
          <div className="md:col-span-7 min-w-0 space-y-4">
            <VariantSelector
              colors={colors}
              sizes={sizes}
              variants={activeProduct.variants}
              sizeChartData={activeProduct.config.sizeChartData}
              selectedColorId={selectedColorId}
              selectedSizeId={selectedSizeId}
              quantity={quantity}
              hasTwoSides={hasTwoMainSides}
              onSelectColor={(colorId) => {
                setSelectedColorId(colorId)
                const match = activeProduct.variants.find(
                  (v) => v.colorId === colorId && v.sizeId === selectedSizeId && v.isActive && v.stock > 0
                )
                if (!match) {
                  const fallback = activeProduct.variants.find(
                    (v) => v.colorId === colorId && v.isActive && v.stock > 0
                  )
                  if (fallback) setSelectedSizeId(fallback.sizeId)
                }
              }}
              onSelectSize={setSelectedSizeId}
              onChangeQuantity={setQuantity}
              onJumpToAddons={activeProduct.config.addonsEnabled && addons.length > 0 ? handleJumpToAddons : undefined}
            />

            {/* Clean Customization Tools Strip */}
            <div className="bg-card border border-border/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Create Your Own
                </span>
                <button
                  type="button"
                  onClick={() => document.getElementById('artwork-library')?.scrollIntoView({ behavior: 'smooth' })}
                  className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1"
                >
                  Browse Designs <ArrowDown size={11} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {activeProduct.config.customUploadEnabled && (
                  <button
                    type="button"
                    onClick={() => setCustomUploadOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-border hover:border-primary bg-background text-foreground hover:text-primary text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <Upload size={14} className="shrink-0" />
                    <span>Upload Art</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCustomTextOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-border hover:border-primary bg-background text-foreground hover:text-primary text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Type size={14} className="shrink-0" />
                  <span>Add Text / #</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFocusEditorOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-primary/50 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Maximize2 size={14} className="shrink-0" />
                  <span>Zoom Editor</span>
                </button>
              </div>

              {layers.length > 0 && (
                <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground truncate">
                    <strong className="text-foreground">{layers.length}</strong> customization{layers.length > 1 ? 's' : ''} applied — open Zoom Editor to resize, drag, or move placement.
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusEditorOpen(true)}
                    className="text-primary font-bold uppercase text-[11px] tracking-wider shrink-0 hover:underline cursor-pointer"
                  >
                    Edit →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Full-Width Design Gallery Section */}
        <DesignBrowser
          categoryTree={categoryTree}
          tags={displayTags}
          designs={designs}
          loadingDesigns={loadingDesigns}
          page={designPage}
          totalPages={designTotalPages}
          selectedCategorySlug={selectedCategorySlug}
          selectedTagSlug={selectedTagSlug}
          searchQuery={searchQuery}
          sortBy={sortBy}
          appliedDesignIds={appliedDesignIdsOnSide}
          activeSide={activeSide}
          onSelectCategory={(slug) => {
            setSelectedCategorySlug(slug)
            setSelectedTagSlug(null)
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
          onEditDesign={() => setFocusEditorOpen(true)}
        />

        {/* Optional Add-ons (Below Design Gallery) */}
        {activeProduct.config.addonsEnabled && (
          <AddonRecommendations
            addons={addons}
            appliedLayers={layers}
            open={addonsOpen}
            onOpenChange={setAddonsOpen}
            onToggleAddon={handleToggleAddon}
            onClearSlot={(slotKey) =>
              setLayers((prev) =>
                prev.filter((l) => {
                  if (l.layerType !== 'ADDON') return true
                  if (slotKey === 'both_sleeves') {
                    return l.placementKey !== 'left_sleeve' && l.placementKey !== 'right_sleeve'
                  }
                  return l.placementKey !== 'left_chest'
                })
              )
            }
          />
        )}

        {/* Custom Artwork Disclaimer */}
        {layers.some((l) => l.layerType === 'CUSTOM_UPLOAD') && (
          <div className="p-4 sm:p-5 bg-card border border-primary/40 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Custom Artwork Print Notice
            </p>
            <div className="text-xs text-muted-foreground space-y-1.5 leading-relaxed">
              <p>
                The digital preview is an approximate representation. Minor variations in print
                color, placement, and appearance may occur due to fabric and printing tolerances.
              </p>
              <p className="font-semibold text-foreground">
                Support: {activeProduct.config.disclaimerEmail} ·{' '}
                {activeProduct.config.disclaimerPhone}
              </p>
            </div>
            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={(e) => setDisclaimerAccepted(e.target.checked)}
                className="mt-0.5 accent-primary w-4 h-4"
              />
              <span className="text-xs font-semibold text-foreground">
                I have reviewed my uploaded artwork and preview and acknowledge the custom print terms.
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Sticky Bottom Purchase Bar */}
      <StickyPurchaseBar
        quote={quote}
        quoting={quoting}
        adding={addingToCart}
        outOfStock={outOfStock}
        hasLayers={hasMainDesign}
        isEditingExisting={Boolean(loadedFromConfigId)}
        onAddToCart={handleAddToCart}
        miniPreview={{
          frontImage: currentFrontMockup,
          backImage: currentBackMockup,
          activeSide,
          layers,
          onOpenPreview: () => setZoomPreviewOpen(true),
        }}
      />

      {/* Fullscreen Zoom & Focus Editor Modal (Vistaprint-style Zoomable Studio) */}
      <TshirtFocusEditorModal
        open={focusEditorOpen}
        onOpenChange={setFocusEditorOpen}
        product={activeProduct}
        colors={colors}
        sizes={sizes}
        selectedColorId={selectedColorId}
        selectedSizeId={selectedSizeId}
        onSelectColor={(colorId) => {
          setSelectedColorId(colorId)
          const match = activeProduct.variants.find(
            (v) => v.colorId === colorId && v.sizeId === selectedSizeId && v.isActive && v.stock > 0
          )
          if (!match) {
            const fallback = activeProduct.variants.find(
              (v) => v.colorId === colorId && v.isActive && v.stock > 0
            )
            if (fallback) setSelectedSizeId(fallback.sizeId)
          }
        }}
        onSelectSize={setSelectedSizeId}
        activeSide={activeSide}
        onSwitchSide={setActiveSide}
        layers={layers}
        activePrintZones={activePrintZones}
        selectedLayerUid={selectedLayerUid}
        onSelectLayer={setSelectedLayerUid}
        onUpdateLayerRect={handleUpdateLayerRect}
        onMoveLayerPlacement={handleMoveLayerPlacement}
        onRemoveLayer={(uid) => {
          setLayers((prev) => prev.filter((l) => l.uid !== uid))
          if (selectedLayerUid === uid) setSelectedLayerUid(null)
        }}
        onClearSide={(side) =>
          setLayers((prev) => prev.filter((l) => !(l.side === side && l.layerType !== 'ADDON')))
        }
        onResetAll={() => {
          setLayers([])
          setDisclaimerAccepted(false)
          setSelectedLayerUid(null)
          setActiveSide('FRONT')
        }}
        onOpenCustomUpload={() => setCustomUploadOpen(true)}
        onOpenCustomText={() => setCustomTextOpen(true)}
        addons={addons}
        onToggleAddon={handleToggleAddon}
        categoryTree={categoryTree}
        designs={designs}
        loadingDesigns={loadingDesigns}
        selectedCategorySlug={selectedCategorySlug}
        onSelectCategory={(slug) => {
          setSelectedCategorySlug(slug)
          setSelectedTagSlug(null)
          setDesignPage(1)
        }}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q)
          setDesignPage(1)
        }}
        appliedDesignIds={appliedDesignIdsOnSide}
        onSelectDesign={handleSelectDesign}
        quote={quote}
        addingToCart={addingToCart}
        hasMainDesign={hasMainDesign}
        outOfStock={outOfStock}
        isEditingExisting={Boolean(loadedFromConfigId)}
        disclaimerAccepted={disclaimerAccepted}
        onChangeDisclaimer={setDisclaimerAccepted}
        onSaveToCart={handleAddToCart}
        onCreateAnother={() => {
          setLayers([])
          setActiveSide('FRONT')
          setDisclaimerAccepted(false)
          setLoadedFromConfigId(null)
          setSelectedLayerUid(null)
          if (initialConfigParam) router.replace('/tshirts')
        }}
        activeMockupUrl={activeMockupUrl}
        preloadMockupUrls={preloadMockupUrls}
        activeColorSlug={activeColorSlug}
        onOpenPreviewModal={() => setZoomPreviewOpen(true)}
      />

      {/* Custom Upload Modal */}
      <CustomUploadModal
        open={customUploadOpen}
        onOpenChange={setCustomUploadOpen}
        productId={activeProduct.id}
        colorId={selectedColorId}
        sizeId={selectedSizeId}
        activeSide={activeSide}
        config={activeProduct.config}
        guestToken={guestToken}
        onApplyUpload={handleApplyCustomUpload}
      />

      {/* Custom Text / Name & Number Modal */}
      <CustomTextModal
        open={customTextOpen}
        onOpenChange={setCustomTextOpen}
        activeSide={activeSide}
        textPrice={activeProduct.config.customTextPrice ?? 49}
        garmentHexColor={activeColor?.hexCode || '#0B0B0B'}
        onApplyText={handleApplyCustomText}
      />

      {/* In-Place Large Front & Back Live Preview Modal (preserves scroll position on mobile) */}
      <CustomTshirtPreviewModal
        open={zoomPreviewOpen}
        onOpenChange={setZoomPreviewOpen}
        title={activeProduct.title}
        subtitle={`${activeColor?.name || 'Custom'} · Size ${
          sizes.find((s) => s.id === selectedSizeId)?.name || ''
        }`.trim()}
        frontImage={currentFrontMockup}
        backImage={currentBackMockup}
        layers={layers.map((l) => {
          const spec = quote?.layerPrintSpecs?.find(
            (s) => s.placementKey === l.placementKey && s.side === l.side && s.layerType === l.layerType
          )
          return {
            label: l.title,
            side: l.side,
            placementKey: l.placementKey,
            previewUrl: l.previewUrl,
            normX: l.normX,
            normY: l.normY,
            normWidth: l.normWidth,
            normHeight: l.normHeight,
            rotationDeg: l.rotationDeg,
            physicalInches: spec
              ? `${spec.physicalWidthInches}" × ${spec.physicalHeightInches}" · ${spec.physicalWidthCm} × ${spec.physicalHeightCm} cm`
              : undefined,
          }
        })}
      />
    </div>
  )
}
