import type { CustomTextSpec } from './types'

export const TEXT_FONT_OPTIONS = [
  { id: 'display', label: 'Block / Jersey', family: 'Impact, Arial Black, sans-serif' },
  { id: 'sans', label: 'Modern Bold', family: 'Arial, Helvetica, sans-serif' },
  { id: 'serif', label: 'Classic Serif', family: 'Georgia, Times New Roman, serif' },
  { id: 'mono', label: 'Tech Mono', family: 'Courier New, monospace' },
] as const

export const TEXT_COLOR_SWATCHES = [
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Jet Black', hex: '#111111' },
  { label: 'Studio Gold', hex: '#EAB308' },
  { label: 'Crimson Red', hex: '#EF4444' },
  { label: 'Sky Blue', hex: '#38BDF8' },
  { label: 'Royal Blue', hex: '#2563EB' },
  { label: 'Mint Green', hex: '#34D399' },
  { label: 'Hot Pink', hex: '#EC4899' },
] as const

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Generates a transparent vector SVG data-URL and exact bounding aspect ratio for any
 * Custom Text / Jersey Name + Number block so Konva, thumbnails, and Cart stay crisp.
 */
export function buildCustomTextSvgDataUrl(spec: CustomTextSpec): {
  dataUrl: string
  aspectRatio: number
  displayTitle: string
} {
  const cleanText = (spec.text || '').trim()
  const cleanNumber = (spec.numberText || '').trim()
  const fontFamily = spec.fontFamily || TEXT_FONT_OPTIONS[0].family
  const color = spec.textColor || '#FFFFFF'
  const weight = spec.fontWeight === 'normal' ? '600' : spec.fontWeight || '900'
  const align = spec.textAlign || 'center'

  const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle'
  const svgW = 600
  const xPos = align === 'left' ? 24 : align === 'right' ? svgW - 24 : svgW / 2

  if (spec.mode === 'NAME_NUMBER') {
    const nameLines = cleanText ? [cleanText.toUpperCase()] : []
    const numStr = cleanNumber || '07'
    const nameFontSize = nameLines.length ? Math.min(78, Math.max(38, Math.floor(460 / Math.max(4, nameLines[0].length)))) : 0
    const numFontSize = 210
    const svgH = (nameLines.length ? 96 : 16) + 230
    const numY = (nameLines.length ? 110 : 30) + numFontSize * 0.85

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
      ${
        nameLines.length
          ? `<text x="${xPos}" y="76" text-anchor="${anchor}" font-family="${escapeXml(
              fontFamily
            )}" font-size="${nameFontSize}" font-weight="${weight}" letter-spacing="3" fill="${escapeXml(
              color
            )}">${escapeXml(nameLines[0])}</text>`
          : ''
      }
      <text x="${xPos}" y="${numY}" text-anchor="${anchor}" font-family="${escapeXml(
      fontFamily
    )}" font-size="${numFontSize}" font-weight="900" fill="${escapeXml(color)}">${escapeXml(
      numStr
    )}</text>
    </svg>`

    const displayTitle = [cleanText, cleanNumber ? `#${cleanNumber}` : ''].filter(Boolean).join(' ')
    return {
      dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      aspectRatio: svgW / svgH,
      displayTitle: displayTitle || 'Name & Number',
    }
  }

  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)

  const longest = Math.max(4, ...lines.map((l) => l.length))
  const fontSize = Math.min(92, Math.max(40, Math.floor(520 / (longest * 0.65))))
  const lineHeight = Math.round(fontSize * 1.2)
  const svgH = Math.max(120, lines.length * lineHeight + 36)

  const textEls = lines
    .map((line, i) => {
      const y = 24 + fontSize * 0.85 + i * lineHeight
      return `<text x="${xPos}" y="${y}" text-anchor="${anchor}" font-family="${escapeXml(
        fontFamily
      )}" font-size="${fontSize}" font-weight="${weight}" fill="${escapeXml(color)}">${escapeXml(
        line
      )}</text>`
    })
    .join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${textEls}</svg>`

  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    aspectRatio: svgW / svgH,
    displayTitle: lines.join(' / ') || 'Custom Text',
  }
}
