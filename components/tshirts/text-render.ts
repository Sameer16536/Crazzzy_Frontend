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

  if (spec.mode === 'NAME_NUMBER') {
    const svgW = 520
    const xPos = align === 'left' ? 20 : align === 'right' ? svgW - 20 : svgW / 2
    const nameLines = cleanText ? [cleanText.toUpperCase()] : []
    const numStr = cleanNumber || '07'
    const nameFontSize = nameLines.length
      ? Math.min(110, Math.max(54, Math.floor(440 / Math.max(4, nameLines[0].length * 0.62))))
      : 0
    const numFontSize =
      numStr.length >= 3 ? Math.max(180, Math.round((440 * 2.1) / numStr.length)) : 440
    const nameBaseline = 104
    const numCapHeight = Math.round(numFontSize * 0.78)
    const numBaseline = (nameLines.length ? 152 : 30) + numCapHeight
    const svgH = numBaseline + 28

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
      ${
        nameLines.length
          ? `<text x="${xPos}" y="${nameBaseline}" text-anchor="${anchor}" font-family="${escapeXml(
              fontFamily
            )}" font-size="${nameFontSize}" font-weight="${weight}" letter-spacing="6" fill="${escapeXml(
              color
            )}">${escapeXml(nameLines[0])}</text>`
          : ''
      }
      <text x="${xPos}" y="${numBaseline}" text-anchor="${anchor}" font-family="${escapeXml(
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

  const svgW = 480
  const xPos = align === 'left' ? 12 : align === 'right' ? svgW - 12 : svgW / 2

  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)

  const longest = Math.max(2, ...lines.map((l) => l.length))
  const fontSize = Math.min(138, Math.max(40, Math.floor(450 / (longest * 0.62))))
  const lineHeight = Math.round(fontSize * 1.15)
  const svgH = Math.max(100, lines.length * lineHeight + 20)

  const textEls = lines
    .map((line, i) => {
      const y = 12 + fontSize * 0.85 + i * lineHeight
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
