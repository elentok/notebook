import type { GraphHabit, Size } from "../notebook/types"
import { fitSize } from "./font"
import { readMonth } from "../notebook/week"
import { blockTops, heading, words } from "./habit"
import { MARGIN, RULE, type Shape } from "./shapes"

// Rows of 5 mm in a block, and the length of the line for an empty name.
const LOOK: Record<Size, { rows: number; nameLine: number }> = {
  a6: { rows: 7, nameLine: 69 },
  a7: { rows: 4, nameLine: 38 },
  "field-notes": { rows: 6, nameLine: 53 },
  passport: { rows: 5, nameLine: 38 },
}

const PLOT_LEFT = 10
const HEAVY = "#777"

/** The smallest of 1, 2, 3, 5, 10, 20… that covers `span` in `rows` steps. */
function scaleStep(span: number, rows: number): number {
  for (let power = 1; ; power *= 10) {
    const step = [1, 2, 3, 5].find((factor) => factor * power * rows >= span)
    if (step) return step * power
  }
}

function block(width: number, size: Size, habit: GraphHabit, top: number): Shape[] {
  const { rows, nameLine } = LOOK[size]
  const month = readMonth(habit.month)
  const right = width - MARGIN
  const plotTop = top + 5.5
  const bottom = plotTop + rows * 5

  const shapes = heading(habit.name, `${month.name} ${month.year}`, {
    left: MARGIN,
    right,
    baseline: top + 3.2,
    nameSize: 3.2,
    monthSize: 2.6,
    line: { y: top + 3.6, length: nameLine },
  })

  for (let i = 0; i <= rows; i++) {
    const y = plotTop + i * 5
    const zero = i === rows
    shapes.push({
      type: "line",
      x1: PLOT_LEFT,
      y1: y,
      x2: right,
      y2: y,
      width: zero ? 0.2 : 0.15,
      color: zero ? HEAVY : RULE,
    })
  }

  const column = (right - PLOT_LEFT) / month.days
  for (let day = 1; day <= month.days; day++) {
    const x = PLOT_LEFT + (day - 0.5) * column
    const fifth = day % 5 === 0
    const color = fifth ? HEAVY : "#c4c4c4"
    shapes.push({ type: "line", x1: x, y1: plotTop, x2: x, y2: bottom, width: 0.12, color })
    // Only A6 has room for every number.
    if (size === "a6" || day === 1 || fifth) {
      shapes.push(words(String(day), x, bottom + 2.7, 1.8, 0.5))
    }
  }

  const { scale: highest, lowest = null } = habit
  if (highest !== null || lowest !== null) {
    const from = lowest ?? 0
    const step = highest === null ? 0 : scaleStep(highest - from, rows)
    // With no highest value, only the bottom line has a number.
    for (let i = 0; i <= (highest === null ? 0 : rows); i++) {
      const value = String(from + i * step)
      const fitted = fitSize(value, 2.2, false, PLOT_LEFT - 1 - MARGIN)
      shapes.push(words(value, PLOT_LEFT - 1, bottom - i * 5 + 0.8, fitted, 1))
    }
  }
  return shapes
}

/** Three habit graphs, one above the other. */
export function graphShapes(
  width: number,
  height: number,
  size: Size,
  habits: GraphHabit[],
): Shape[] {
  const tops = blockTops(height, 5.5 + LOOK[size].rows * 5 + 3)
  return habits.flatMap((habit, i) => block(width, size, habit, tops[i]))
}
