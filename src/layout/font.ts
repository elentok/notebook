import * as fontkit from "fontkit"
import arimoBold from "../fonts/Arimo-Bold.ttf?inline"
import arimoRegular from "../fonts/Arimo-Regular.ttf?inline"
// Inlined, so that layout can measure at once, with no loading step.
import sairaBold from "../fonts/Saira-Bold.ttf?inline"
import sairaRegular from "../fonts/Saira-Regular.ttf?inline"

/** A font's two TTF files, as the PDF embeds them and the preview loads them. */
export type Face = { family: string; regular: Uint8Array; bold: Uint8Array }

const decode = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0))

/** Each letter is drawn with the first of these that has it. */
export const FONTS: readonly Face[] = [
  { family: "Saira", regular: decode(sairaRegular), bold: decode(sairaBold) },
  { family: "Arimo", regular: decode(arimoRegular), bold: decode(arimoBold) },
]

const open = (bytes: Uint8Array) => fontkit.create(bytes as Buffer) as fontkit.Font
const opened = FONTS.map(({ regular, bold }) => ({ regular: open(regular), bold: open(bold) }))

// The PDF writer sets right to left only within one run, so a Hebrew phrase is not split.
const HEBREW = /(\p{Script=Hebrew}(?:[\p{Script=Hebrew}\p{M}\s\p{P}]*[\p{Script=Hebrew}\p{M}])?)/u
const letters = new Intl.Segmenter()

/** The text cut into stretches of one font each. `font` is a place in `FONTS`. */
export function fontRuns(text: string, isBold: boolean): { text: string; font: number }[] {
  const style = isBold ? "bold" : "regular"
  const find = (piece: string) =>
    opened.findIndex((face) =>
      [...piece].every((c) => face[style].hasGlyphForCodePoint(c.codePointAt(0) as number)),
    )
  // The odd parts of the split are the Hebrew phrases.
  const pieces = text
    .split(HEBREW)
    .flatMap((part, i) => (i % 2 ? [part] : Array.from(letters.segment(part), (s) => s.segment)))

  const runs: { text: string; font: number }[] = []
  for (const piece of pieces) {
    let font = find(piece)
    // No font has all of it, such as a letter with a rare accent: go by the letter.
    if (font < 0) font = find(String.fromCodePoint(piece.codePointAt(0) as number))
    // No font has it: the first one's empty box.
    font = Math.max(font, 0)
    const last = runs.at(-1)
    if (last?.font === font) last.text += piece
    else runs.push({ text: piece, font })
  }
  return runs
}

/** Width in mm of text `size` mm high, with no kerning, as the PDF writer draws it. */
export function measureText(text: string, size: number, isBold: boolean): number {
  let ems = 0
  for (const run of fontRuns(text, isBold)) {
    const font = opened[run.font]![isBold ? "bold" : "regular"]
    // The glyphs' own widths, after ligatures: what the PDF writer puts in the file.
    for (const glyph of font.layout(run.text).glyphs) ems += glyph.advanceWidth / font.unitsPerEm
  }
  return ems * size
}

/** The size to draw `text` with so that it is at most `maxWidth` mm wide. */
export function fitSize(text: string, size: number, isBold: boolean, maxWidth: number): number {
  const width = measureText(text, size, isBold)
  return width <= maxWidth ? size : (size * maxWidth) / width
}
