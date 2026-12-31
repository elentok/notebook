// Inlined, so that layout can measure at once, with no loading step.
import boldUrl from "../fonts/Arimo-Bold.ttf?inline"
import regularUrl from "../fonts/Arimo-Regular.ttf?inline"

/** The two TTF files, as the PDF embeds them. */
export type Fonts = { regular: Uint8Array; bold: Uint8Array }

const decode = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0))

export const FONTS: Fonts = { regular: decode(regularUrl), bold: decode(boldUrl) }

function widthReader(bytes: Uint8Array<ArrayBuffer>): (code: number) => number {
  const view = new DataView(bytes.buffer)
  const u16 = (at: number) => view.getUint16(at)
  const tables: Record<string, number> = {}
  for (let at = 12; at < 12 + u16(4) * 16; at += 16) {
    tables[String.fromCharCode(...bytes.subarray(at, at + 4))] = view.getUint32(at + 8)
  }
  const unitsPerEm = u16(tables.head + 18)
  const widthCount = u16(tables.hhea + 34)

  // Arimo maps characters with a "format 4" table only, so it has none above U+FFFF.
  let map = 0
  for (let i = 0; i < u16(tables.cmap + 2); i++) {
    const table = tables.cmap + view.getUint32(tables.cmap + 8 + i * 8)
    if (u16(table) === 4) map = table
  }
  const segments = u16(map + 6) / 2
  const ends = map + 14
  const starts = ends + segments * 2 + 2
  const deltas = starts + segments * 2
  const offsets = deltas + segments * 2

  /** Glyph 0 is the empty box. */
  function glyph(code: number): number {
    for (let i = 0; i < segments; i++) {
      if (code > u16(ends + i * 2)) continue
      const start = u16(starts + i * 2)
      if (code < start) return 0
      const delta = u16(deltas + i * 2)
      const offset = u16(offsets + i * 2)
      if (offset === 0) return (code + delta) & 0xffff
      const found = u16(offsets + i * 2 + offset + (code - start) * 2)
      return found === 0 ? 0 : (found + delta) & 0xffff
    }
    return 0
  }

  // Glyphs past the end of the list share the last width.
  return (code) => u16(tables.hmtx + Math.min(glyph(code), widthCount - 1) * 4) / unitsPerEm
}

const regular = widthReader(FONTS.regular as Uint8Array<ArrayBuffer>)
const bold = widthReader(FONTS.bold as Uint8Array<ArrayBuffer>)

/** Width in mm of text `size` mm high, with no kerning, as the PDF writer draws it. */
export function measureText(text: string, size: number, isBold: boolean): number {
  const width = isBold ? bold : regular
  let ems = 0
  for (const character of text) ems += width(character.codePointAt(0) as number)
  return ems * size
}

/** The size to draw `text` with so that it is at most `maxWidth` mm wide. */
export function fitSize(text: string, size: number, isBold: boolean, maxWidth: number): number {
  const width = measureText(text, size, isBold)
  return width <= maxWidth ? size : (size * maxWidth) / width
}
