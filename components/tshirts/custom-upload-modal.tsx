'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { Upload, AlertTriangle, CheckCircle2, Loader2, Info } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { api } from '@/lib/api-client'
import { resolveImageUrl } from '@/lib/catalog/catalog-context'
import { toast } from 'sonner'
import type { BuilderConfig, CustomUploadResponse, PrintZone } from './types'

interface CustomUploadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: number
  colorId: number | null
  sizeId: number | null
  printZones: PrintZone[]
  defaultPlacementKey: string
  config: BuilderConfig
  guestToken: string
  onApplyUpload: (
    upload: CustomUploadResponse,
    placementKey: string,
    disclaimerAccepted: boolean
  ) => void
}

export function CustomUploadModal({
  open,
  onOpenChange,
  productId,
  colorId,
  sizeId,
  printZones,
  defaultPlacementKey,
  config,
  guestToken,
  onApplyUpload,
}: CustomUploadModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [placementKey, setPlacementKey] = useState(defaultPlacementKey)
  const [uploading, setUploading] = useState(false)
  const [uploadResult, setUploadResult] = useState<CustomUploadResponse | null>(null)
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const eligibleZones = printZones.filter((z) =>
    config.allowedPlacements.includes(z.placementKey)
  )

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMsg(null)

    const maxBytes = config.maxUploadSizeMb * 1024 * 1024
    if (file.size > maxBytes) {
      setErrorMsg(`File exceeds ${config.maxUploadSizeMb} MB limit.`)
      return
    }

    const fd = new FormData()
    fd.append('artwork', file)
    fd.append('productId', String(productId))
    if (sizeId) fd.append('sizeId', String(sizeId))
    if (colorId) fd.append('colorId', String(colorId))
    fd.append('placementKey', placementKey)
    fd.append('guestToken', guestToken)

    setUploading(true)
    try {
      const res = await api.upload<any>('/builder/uploads', fd, {
        headers: { 'x-guest-token': guestToken },
      })
      setUploadResult(res.data)
      toast.success('Artwork validated and ready to apply!')
    } catch (err: any) {
      setErrorMsg(err.message || 'Upload validation failed.')
      setUploadResult(null)
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleApply = () => {
    if (!uploadResult) return
    if (!disclaimerAccepted) {
      toast.error('Please acknowledge the custom artwork disclaimer.')
      return
    }
    onApplyUpload(uploadResult, placementKey, true)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="uppercase tracking-wider text-base font-black">
            Upload Custom Artwork (+₹{config.customUploadPrice})
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Target Print Zone */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Target Placement
            </label>
            <select
              value={placementKey}
              onChange={(e) => setPlacementKey(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-background border border-border text-xs font-semibold"
            >
              {eligibleZones.map((z) => (
                <option key={z.placementKey} value={z.placementKey}>
                  {z.name} ({z.side}) — Max {z.maxWidthInches}&quot; × {z.maxHeightInches}&quot;
                </option>
              ))}
            </select>
          </div>

          {/* Dropzone */}
          <div
            onClick={() => !uploading && fileRef.current?.click()}
            className="border-2 border-dashed border-border hover:border-primary/60 rounded-xl p-6 text-center cursor-pointer transition-colors bg-muted/20"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleFileChange}
              className="hidden"
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="animate-spin text-primary" size={28} />
                <p className="text-xs font-semibold">Validating file signature, DPI & dimensions...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="text-primary" size={26} />
                <p className="text-xs font-bold text-foreground">
                  Click to upload PNG (transparent recommended) or JPG
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Max {config.maxUploadSizeMb} MB · Recommended {config.minDpiWarning}+ DPI · Auto-fits proportionally
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {uploadResult && (
            <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 rounded-lg bg-white/80 border border-border shrink-0 overflow-hidden">
                  <Image
                    src={resolveImageUrl(uploadResult.previewUrl)}
                    alt={uploadResult.originalFilename}
                    fill
                    className="object-contain p-1"
                  />
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <p className="font-bold text-foreground truncate">{uploadResult.originalFilename}</p>
                  <p className="text-muted-foreground font-mono">
                    {uploadResult.widthPx} × {uploadResult.heightPx} px ·{' '}
                    {uploadResult.hasTransparency ? 'Transparent PNG' : 'Opaque'}
                  </p>
                  <p className="text-primary font-semibold font-mono">
                    Auto-fit: {uploadResult.recommendedPhysicalWidthInches}&quot; ×{' '}
                    {uploadResult.recommendedPhysicalHeightInches}&quot; (~{uploadResult.effectiveDpiAtRecommendedSize} DPI)
                  </p>
                </div>
              </div>

              {uploadResult.warnings?.length > 0 && (
                <div className="space-y-1.5">
                  {uploadResult.warnings.map((w, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded-lg text-[11px] flex items-start gap-2 ${
                        w.severity === 'warning'
                          ? 'bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400'
                          : 'bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      <Info size={13} className="shrink-0 mt-0.5" />
                      <span>{w.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mandatory Custom Upload Disclaimer */}
          <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-[11px] text-muted-foreground space-y-2 leading-relaxed">
            <p>
              Please review your uploaded artwork and T-shirt preview carefully before placing your order.
              The digital preview is an approximate representation of the final product. Minor variations in
              print color, placement and appearance may occur due to fabric, printing processes and production tolerances.
            </p>
            <p>Ensure your uploaded artwork has sufficient resolution and quality.</p>
            <p className="font-semibold text-foreground">
              Support Email: {config.disclaimerEmail} · Phone: {config.disclaimerPhone}
            </p>
            <label className="flex items-start gap-2 pt-1 text-foreground font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={(e) => setDisclaimerAccepted(e.target.checked)}
                className="mt-0.5 accent-primary"
              />
              <span>I acknowledge and accept the custom artwork printing conditions.</span>
            </label>
          </div>

          <button
            type="button"
            disabled={!uploadResult || !disclaimerAccepted}
            onClick={handleApply}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 size={15} />
            Apply Custom Artwork to T-Shirt
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
