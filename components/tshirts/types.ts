export interface BuilderColor {
  id: number
  name: string
  slug: string
  hexCode: string
  displayOrder: number
  isActive: boolean
}

export interface BuilderSize {
  id: number
  name: string
  code: string
  measurements?: {
    chestInches?: number
    lengthInches?: number
    shoulderInches?: number
    sleeveInches?: number
    maxPrintW?: number
    maxPrintH?: number
    [key: string]: any
  } | null
  displayOrder: number
  isActive: boolean
}

export interface BuilderMockup {
  id: number
  productId: number
  colorId: number
  side: string
  imageUrl: string
  widthPx?: number | null
  heightPx?: number | null
}

export interface BuilderVariant {
  id: number
  productId: number
  colorId: number
  sizeId: number
  sku: string
  additionalPrice: number
  stock: number
  isActive: boolean
}

export interface PrintZone {
  id: number
  placementKey: string
  name: string
  placementType: string
  side: string
  normX: number
  normY: number
  normWidth: number
  normHeight: number
  maxWidthInches: number
  maxHeightInches: number
  preferredWidthInches?: number | null
  preferredHeightInches?: number | null
  alignment: string
  defaultRotation: number
}

export interface BuilderConfig {
  mainDesignEnabled: boolean
  maxTotalLayers: number
  maxFrontLayers: number
  maxBackLayers: number
  allowedSides: string[]
  allowedPlacements: string[]
  allowDuplicateDesign: boolean
  allowOverlap: boolean
  allowSameZoneMultiple: boolean
  customUploadEnabled: boolean
  customUploadPrice: number
  customLogoUploadPrice?: number
  customTextPrice?: number
  addonsEnabled: boolean
  maxUploadSizeMb: number
  minDpiWarning: number
  minDpiBlock: number
  maxPixelWidth: number
  maxPixelHeight: number
  allowedUploadMimes: string[]
  frontPlacementFee: number
  backPlacementFee: number
  twoSidePrintFee: number
  disclaimerEmail: string
  disclaimerPhone: string
  sizeChartData?: any
}

export interface BuilderProduct {
  id: number
  title: string
  slug: string
  description?: string | null
  basePrice: number
  originalPrice?: number | null
  imageUrl?: string | null
  mockups: BuilderMockup[]
  variants: BuilderVariant[]
  config: BuilderConfig
}

export interface DesignCategoryNode {
  id: number
  name: string
  slug: string
  description?: string | null
  thumbnailUrl?: string | null
  parentId?: number | null
  displayOrder: number
  recommendedAddonIds: number[]
  designCount: number
  children: DesignCategoryNode[]
}

export interface DesignTag {
  id: number
  name: string
  slug: string
}

export interface BuilderDesign {
  id: number
  code: string
  title: string
  slug: string
  description?: string | null
  pricingMode: 'INCLUDED' | 'FREE' | 'FIXED' | string
  extraPrice: number
  isTrending: boolean
  isBestSeller: boolean
  isNewArrival: boolean
  isFeatured: boolean
  isRecommended: boolean
  thumbnailUrl?: string | null
  previewUrl?: string | null
  categories: { id: number; name: string; slug: string }[]
  tags: DesignTag[]
  compatibility?: {
    allowedSides: string[]
    allowedPlacements: string[]
    allowedColorIds: number[]
    allowedSizeIds: number[]
    allowedProductIds: number[]
  } | null
}

export interface BuilderAddon {
  id: number
  code: string
  name: string
  addonType: string
  description?: string | null
  price: number
  defaultPlacementKey: string
  previewUrl?: string | null
  widthPx?: number | null
  heightPx?: number | null
  compatibilityLabel: string
}

export interface UploadWarning {
  code: string
  message: string
  severity: 'info' | 'warning'
}

export interface CustomUploadResponse {
  id: string
  originalFilename: string
  previewUrl: string
  widthPx: number
  heightPx: number
  aspectRatio: number
  hasTransparency: boolean
  hasWhiteBackground: boolean
  excessivePadding: boolean
  dominantTone?: string | null
  recommendedPhysicalWidthInches: number
  recommendedPhysicalHeightInches: number
  effectiveDpiAtRecommendedSize: number
  warnings: UploadWarning[]
}

export interface CustomTextSpec {
  mode: 'TEXT' | 'NAME_NUMBER'
  text: string
  numberText?: string
  fontFamily: string
  fontLabel: string
  textColor: string
  fontWeight: 'normal' | 'bold' | '900'
  textAlign: 'left' | 'center' | 'right'
}

export interface LayerPrintSpec {
  placementKey: string
  side: string
  layerType: string
  resolvedTitle: string
  placementZoneName: string
  physicalWidthInches: number
  physicalHeightInches: number
  physicalWidthCm: number
  physicalHeightCm: number
  zoneMaxWidthInches: number
  zoneMaxHeightInches: number
  scalePercent: number
  offsetXInches: number
  offsetYInches: number
}

export interface CanvasLayer {
  uid: string
  layerType: 'DESIGN' | 'ADDON' | 'CUSTOM_UPLOAD' | 'CUSTOM_TEXT'
  title: string
  previewUrl: string
  designId?: number
  addonId?: number
  customUploadId?: string
  placementKey: string
  side: string
  normX: number
  normY: number
  normWidth: number
  normHeight: number
  rotationDeg: number
  aspectRatio?: number
  price?: number
  warnings?: UploadWarning[]
  originalFilename?: string
  metadata?: Record<string, any> | null
}

export interface QuoteResult {
  unitPrice: number
  quantity: number
  lineTotal: number
  basePrice: number
  variantDelta: number
  designsTotal: number
  placementFeesTotal: number
  addonsTotal: number
  customUploadsTotal: number
  breakdown: { label: string; type: string; amount: number }[]
  layerPrintSpecs?: LayerPrintSpec[]
}
