'use client'

import { useState, useEffect, useMemo } from 'react'
import { Type, Hash, CheckCircle2, AlignLeft, AlignCenter, AlignRight } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  TEXT_FONT_OPTIONS,
  TEXT_COLOR_SWATCHES,
  buildCustomTextSvgDataUrl,
} from './text-render'
import type { CustomTextSpec } from './types'

export type TextPlacementKey = 'front_centre' | 'back_centre' | 'left_chest'

interface CustomTextModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeSide: 'FRONT' | 'BACK'
  textPrice: number
  garmentHexColor?: string
  onApplyText: (
    spec: CustomTextSpec,
    placementKey: TextPlacementKey,
    dataUrl: string,
    aspectRatio: number,
    displayTitle: string
  ) => void
}

export function CustomTextModal({
  open,
  onOpenChange,
  activeSide,
  textPrice,
  garmentHexColor = '#0B0B0B',
  onApplyText,
}: CustomTextModalProps) {
  const [mode, setMode] = useState<'TEXT' | 'NAME_NUMBER'>('TEXT')
  const [placementKey, setPlacementKey] = useState<TextPlacementKey>(
    activeSide === 'BACK' ? 'back_centre' : 'front_centre'
  )
  const [text, setText] = useState('')
  const [numberText, setNumberText] = useState('07')
  const [fontId, setFontId] = useState<string>(TEXT_FONT_OPTIONS[0].id)
  const [textColor, setTextColor] = useState<string>('#FFFFFF')
  const [fontWeight, setFontWeight] = useState<'bold' | '900'>('900')
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center')

  useEffect(() => {
    if (open) {
      setPlacementKey(activeSide === 'BACK' ? 'back_centre' : 'front_centre')
      const hex = garmentHexColor.replace('#', '')
      if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16)
        const g = parseInt(hex.slice(2, 4), 16)
        const b = parseInt(hex.slice(4, 6), 16)
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
        setTextColor(lum > 0.65 ? '#111111' : '#FFFFFF')
      }
    }
  }, [open, activeSide, garmentHexColor])

  const selectedFont =
    TEXT_FONT_OPTIONS.find((f) => f.id === fontId) || TEXT_FONT_OPTIONS[0]

  const preview = useMemo(() => {
    const spec: CustomTextSpec = {
      mode,
      text: text || (mode === 'NAME_NUMBER' ? 'CRAZZZY' : 'YOUR TEXT'),
      numberText: mode === 'NAME_NUMBER' ? numberText || '07' : undefined,
      fontFamily: selectedFont.family,
      fontLabel: selectedFont.label,
      textColor,
      fontWeight,
      textAlign,
    }
    return buildCustomTextSvgDataUrl(spec)
  }, [mode, text, numberText, selectedFont, textColor, fontWeight, textAlign])

  const canApply =
    mode === 'NAME_NUMBER'
      ? Boolean(text.trim() || numberText.trim())
      : Boolean(text.trim())

  const handleApply = () => {
    if (!canApply) return
    const spec: CustomTextSpec = {
      mode,
      text: text.trim(),
      numberText: mode === 'NAME_NUMBER' ? numberText.trim() : undefined,
      fontFamily: selectedFont.family,
      fontLabel: selectedFont.label,
      textColor,
      fontWeight,
      textAlign,
    }
    const rendered = buildCustomTextSvgDataUrl(spec)
    onApplyText(spec, placementKey, rendered.dataUrl, rendered.aspectRatio, rendered.displayTitle)
    setText('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[88dvh] overflow-y-auto font-[var(--font-body)]">
        <DialogHeader>
          <DialogTitle className="uppercase tracking-wider text-sm font-black flex items-center gap-2">
            <Type size={16} className="text-primary" />
            Add Text / Name &amp; Number
            {textPrice > 0 && (
              <span className="ml-auto text-xs font-mono text-primary">+₹{textPrice}</span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Style Mode: Free Text vs Jersey Name & Number */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('TEXT')}
              className={`py-2 px-3 border text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 ${
                mode === 'TEXT'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <Type size={13} />
              Custom Text
            </button>
            <button
              type="button"
              onClick={() => setMode('NAME_NUMBER')}
              className={`py-2 px-3 border text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 ${
                mode === 'NAME_NUMBER'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <Hash size={13} />
              Name &amp; Number
            </button>
          </div>

          {/* Target Placement: Front Centre, Back Centre, or Left Chest */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Placement Zone
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'front_centre', label: 'Front' },
                  { key: 'back_centre', label: 'Back' },
                  { key: 'left_chest', label: 'Left Chest' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPlacementKey(opt.key)}
                  className={`py-2 px-2 border text-[11px] font-bold uppercase tracking-wider transition-all ${
                    placementKey === opt.key
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Text Inputs */}
          {mode === 'NAME_NUMBER' ? (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  Name (Max 24 chars)
                </label>
                <input
                  maxLength={24}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="e.g. KOHLI"
                  className="w-full px-3 py-2 border border-border bg-background text-sm font-bold uppercase"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-muted-foreground block">
                  Number
                </label>
                <input
                  maxLength={4}
                  value={numberText}
                  onChange={(e) => setNumberText(e.target.value)}
                  placeholder="18"
                  className="w-full px-3 py-2 border border-border bg-background text-sm font-mono font-black text-center"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground block">
                Enter Text (Up to 3 lines, 80 chars max)
              </label>
              <textarea
                rows={2}
                maxLength={80}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type a name, team, quote, or slogan..."
                className="w-full px-3 py-2 border border-border bg-background text-sm font-semibold resize-none"
              />
            </div>
          )}

          {/* Font Family & Alignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                Font Style
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {TEXT_FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFontId(f.id)}
                    style={{ fontFamily: f.family }}
                    className={`px-2.5 py-1.5 border text-xs transition-all truncate ${
                      fontId === f.id
                        ? 'border-primary bg-primary/10 text-primary font-bold'
                        : 'border-border bg-card text-foreground'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                Weight &amp; Align
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFontWeight((w) => (w === '900' ? 'bold' : '900'))}
                  className={`px-3 py-1.5 border text-xs font-bold ${
                    fontWeight === '900'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-muted-foreground'
                  }`}
                >
                  {fontWeight === '900' ? 'Heavy' : 'Bold'}
                </button>
                {(['left', 'center', 'right'] as const).map((al) => {
                  const Icon = al === 'left' ? AlignLeft : al === 'right' ? AlignRight : AlignCenter
                  return (
                    <button
                      key={al}
                      type="button"
                      onClick={() => setTextAlign(al)}
                      aria-label={`Align ${al}`}
                      className={`p-1.5 border ${
                        textAlign === al
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-muted-foreground'
                      }`}
                    >
                      <Icon size={14} />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Ink Color Swatches */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Print Ink Color
            </span>
            <div className="flex flex-wrap gap-2">
              {TEXT_COLOR_SWATCHES.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  onClick={() => setTextColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  className={`w-7 h-7 rounded-full border transition-transform ${
                    textColor === c.hex
                      ? 'ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 border-primary'
                      : 'border-black/30 dark:border-white/30'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Live Vector Preview */}
          <div
            style={{ backgroundColor: garmentHexColor }}
            className="border border-border p-4 flex items-center justify-center min-h-[110px]"
          >
            <img
              src={preview.dataUrl}
              alt={preview.displayTitle}
              className="max-h-28 max-w-full object-contain"
            />
          </div>

          <button
            type="button"
            disabled={!canApply}
            onClick={handleApply}
            className="w-full py-3 bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs disabled:opacity-40 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle2 size={15} />
            Apply to{' '}
            {placementKey === 'left_chest'
              ? 'Left Chest'
              : placementKey === 'back_centre'
              ? 'Back'
              : 'Front'}
            {textPrice > 0 ? ` (+₹${textPrice})` : ''}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
