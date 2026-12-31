import type { Size } from "../notebook/types"
import { addDays, weekName } from "../notebook/week"
import { MARGIN, row, type Shape } from "./shapes"

// Rows of 5 mm in each of a page's four blocks.
const ROWS: Record<Size, number[]> = {
  a6: [6, 6, 6, 8],
  a7: [4, 4, 4, 5],
  "field-notes": [6, 6, 6, 6],
  passport: [5, 5, 5, 6],
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function words(text: string, y: number, size: number): Shape {
  return { type: "text", x: MARGIN, y, text, size, bold: true, color: "#222" }
}

function dayName(date: string): string {
  const day = new Date(date)
  return `${DAYS[day.getUTCDay()]} ${day.getUTCDate()}`
}

/** One page of a week: the left one has the week's name and four days, the right one three. */
export function weeklyShapes(width: number, size: Size, start: string, left: boolean): Shape[] {
  const tops = [11]
  for (const rows of ROWS[size]) tops.push(tops[tops.length - 1] + rows * 5)
  const bottom = tops.pop() as number

  const shapes: Shape[] = left ? [words(weekName(start), 9, 3.6)] : []
  for (let y = 11; y <= bottom; y += 5) shapes.push(row(width, y))

  const days = Array.from({ length: 7 }, (_, i) => dayName(addDays(start, i)))
  const labels = left ? days.slice(0, 4) : [...days.slice(4), "Notes"]
  tops.forEach((top, i) => {
    shapes.push(row(width, top, 0.3, "#444"), words(labels[i], top + 3.9, 3.2))
  })
  return shapes
}
