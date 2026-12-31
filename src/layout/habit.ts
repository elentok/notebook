// What habit graphs and habit calendars share. The cover uses `words` too.
import { fitSize, measureText } from "./font"
import { MARGIN, type Shape } from "./shapes"

/** `align` is the part of the text left of `x`: 0 starts there, 0.5 centres, 1 ends there. */
export function words(
  text: string,
  x: number,
  y: number,
  size: number,
  align: 0 | 0.5 | 1,
  { bold = false, color = "#222" } = {},
) {
  const left = x - measureText(text, size, bold) * align
  return { type: "text", x: left, y, text, size, bold, color } satisfies Shape
}

/** The tops of three blocks spread evenly from the top margin to the bottom one. */
export function blockTops(pageHeight: number, blockHeight: number): number[] {
  const gap = (pageHeight - 2 * MARGIN - 3 * blockHeight) / 2
  return [0, 1, 2].map((i) => MARGIN + i * (blockHeight + gap))
}

/**
 * The habit's name on the left and the month on the right. An empty name leaves a line to write on.
 */
export function heading(
  name: string,
  month: string,
  place: {
    left: number
    right: number
    baseline: number
    nameSize: number
    monthSize: number
    line: { y: number; length: number }
  },
): Shape[] {
  const { left, right, baseline, nameSize, line } = place
  const end = words(month, right, baseline, place.monthSize, 1)
  if (name.trim() === "") {
    const x2 = left + line.length
    return [{ type: "line", x1: left, y1: line.y, x2, y2: line.y, width: 0.2, color: "#444" }, end]
  }
  const size = fitSize(name, nameSize, true, end.x - left - 1.5)
  return [words(name, left, baseline, size, 0, { bold: true }), end]
}
