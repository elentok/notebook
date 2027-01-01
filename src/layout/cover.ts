import { SIZES } from "../notebook/sizes"
import type { CoverSettings, Notebook } from "../notebook/types"
import { fitSize } from "./font"
import { words } from "./habit"
import type { Drawing, Shape } from "./shapes"

export type Picture = { width: number; height: number; src: string }

/** How far the picture runs past the trim. */
export const OVERRUN = 3

/** The back on the left and the front on the right, with 0, 0 at the trim's top left corner. */
export function layoutCover({ size, cover }: Notebook, picture: Picture | null): Drawing {
  const page = SIZES[size]
  const width = 2 * page.width
  const { height } = page
  const area = {
    x: -OVERRUN,
    y: -OVERRUN,
    width: width + 2 * OVERRUN,
    height: height + 2 * OVERRUN,
  }
  const shapes: Shape[] = [{ type: "rect", ...area, fill: "#fff" }]
  if (picture) shapes.push(wrapped(picture, cover, area))
  if (!cover.hideLabel) shapes.push(...label(page.width, height, cover))
  for (const f of [0.25, 0.75]) {
    const y = height * f
    const x = page.width
    shapes.push({ type: "line", x1: x, y1: y - 2.5, x2: x, y2: y + 2.5, width: 0.6, color: "#999" })
  }
  return { width, height, shapes }
}

/** One picture around both halves, which always fills `area`. */
function wrapped(
  picture: Picture,
  { x, y, zoom }: CoverSettings,
  area: { x: number; y: number; width: number; height: number },
): Shape {
  const scale = Math.max(area.width / picture.width, area.height / picture.height) * zoom
  const width = picture.width * scale
  const height = picture.height * scale
  return {
    type: "image",
    x: area.x - ((width - area.width) * (x + 1)) / 2,
    y: area.y - ((height - area.height) * (y + 1)) / 2,
    width,
    height,
    src: picture.src,
    clip: area,
  }
}

/** Where the cover label sits, from the trim's top left corner. */
export function labelArea({ width, height }: { width: number; height: number }) {
  return {
    x: width + (width - 0.76 * width) / 2,
    y: 0.18 * height,
    width: 0.76 * width,
    height: 0.22 * height,
  }
}

/** The white box on the front, with the cover's name and date. */
function label(pageWidth: number, pageHeight: number, { name, date }: CoverSettings): Shape[] {
  const { x, y, width, height } = labelArea({ width: pageWidth, height: pageHeight })
  const unit = pageWidth / 105
  const box: Shape = {
    type: "rect",
    x,
    y,
    width,
    height,
    radius: 2 * unit,
    fill: "#fff",
    stroke: "#333",
    strokeWidth: 1,
  }

  /** The words, or a grey line to write on. */
  function row(text: string, down: number, size: number, inset: number, bold: boolean): Shape {
    const baseline = y + down * height
    if (text.trim() === "") {
      const [x1, x2] = [x + inset, x + width - inset]
      return { type: "line", x1, y1: baseline, x2, y2: baseline, width: 0.3, color: "#9a9a9a" }
    }
    const fitted = fitSize(text, size, bold, width - 6)
    const color = bold ? "#111" : "#333"
    return words(text, x + width / 2, baseline, fitted, 0.5, { bold, color })
  }

  return [box, row(name, 0.48, 8 * unit, 5, true), row(date, 0.82, 5 * unit, 12, false)]
}
