'use client'

import { useState, useRef, useEffect } from 'react'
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
import type { BuilderConfig, CustomUploadResponse } from './types'

interface CustomUploadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: number
  colorId: number | null
  sizeId: number | null
  activeSide: 'FRONT' | 'BACK'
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
  activeSide,
  config,
  guestToken,
  onApplyUpload,
}: CustomUploadModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploadTarget, setUploadTarget] = useState<'front_centre' | 'back_centre' | 'left_chest'>(
    activeSide === 'BACK' ? 'back_centre' : 'front_centre'
  )
  const [uploading, setUploading] = useState(false)
  const [uploadResult, setUploadResult] = useState<CustomUploadResponse | null>(null)
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setUploadTarget(activeSide === 'BACK' ? 'back_centre' : 'front_centre')
      setErrorMsg(null)
    }
  }, [open, activeSide])

  const targetPlacementKey = uploadTarget
  const logoFee = Number(config.customLogoUploadPrice ?? 70)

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
    fd.append('placementKey', targetPlacementKey)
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
    onApplyUpload(uploadResult, targetPlacementKey, true)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="uppercase tracking-wider text-sm font-black">
            Upload Custom Artwork
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Freedom to choose Front Centre, Back Centre, or Left Chest Logo */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Apply Custom Artwork To
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'front_centre', label: 'Front' },
                  { key: 'back_centre', label: 'Back' },
                  { key: 'left_chest', label: `Logo (+₹${logoFee})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setUploadTarget(opt.key)}
                  className={`py-2 px-2 border text-[11px] font-bold uppercase tracking-wider transition-all ${
                    uploadTarget === opt.key
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div
            onClick={() => !uploading && fileRef.current?.click()}
            className="border-2 border-dashed border-border hover:border-primary/60 p-6 text-center cursor-pointer transition-colors bg-muted/20"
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
                <p className="text-xs font-semibold">Checking image quality &amp; resolution...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="text-primary" size={24} />
                <p className="text-xs font-bold text-foreground">
                  Tap to upload PNG (transparent recommended) or JPG
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Max {config.maxUploadSizeMb} MB · Automatically fitted to{' '}
                  {uploadTarget === 'left_chest'
                    ? 'Left Chest logo area'
                    : uploadTarget === 'back_centre'
                    ? 'Back print area'
                    : 'Front print area'}
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 bg-destructive/10 border border-destructive/30 text-destructive text-xs font-semibold flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {uploadResult && (
            <div className="bg-muted/30 border border-border p-4 space-y-3">
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 bg-white border border-border shrink-0 overflow-hidden">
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
                    {uploadResult.widthPx} × {uploadResult.heightPx} px
                  </p>
                </div>
              </div>

              {uploadResult.warnings?.length > 0 && (
                <div className="space-y-1.5">
                  {uploadResult.warnings.map((w, i) => (
                    <div
                      key={i}
                      className={`p-2 text-[11px] flex items-start gap-2 ${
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
          <div className="p-3.5 bg-muted/40 border border-border text-[11px] text-muted-foreground space-y-2 leading-relaxed">
            <p>
              Please review your uploaded artwork and T-shirt preview carefully before placing your order.
              The digital preview is an approximate representation of the final product. Minor variations in
              print color, placement and appearance may occur due to fabric, printing processes and production tolerances.
            </p>
            <p>Ensure your uploaded artwork has sufficient resolution and quality.</p>
            <p className="font-semibold text-foreground">
              Support: {config.disclaimerEmail} · {config.disclaimerPhone}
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
            className="w-full py-3 bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs disabled:opacity-40 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 size={15} />
            Apply to{' '}
            {uploadTarget === 'left_chest'
              ? `Left Chest Logo (+₹${logoFee})`
              : uploadTarget === 'back_centre'
              ? 'Back Centre'
              : 'Front Centre'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
