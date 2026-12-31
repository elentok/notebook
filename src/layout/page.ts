import type { BookPage } from "../notebook/pages"
import { SIZES } from "../notebook/sizes"
import type { Notebook } from "../notebook/types"
import { calendarShapes } from "./calendar"
import { graphShapes } from "./graph"
import { linedShapes } from "./lined"
import type { Drawing, Shape } from "./shapes"
import { weeklyShapes } from "./weekly"

export function layoutPage({ size, firstDay }: Notebook, { number, entry }: BookPage): Drawing {
  const { width, height } = SIZES[size]
  let shapes: Shape[]
  // A filler page has no entry.
  if (entry === null || entry.kind === "lined") shapes = linedShapes(width, height)
  else if (entry.kind === "week") {
    shapes = weeklyShapes(width, size, entry.start, number % 2 === 0)
  } else if (entry.kind === "graph") shapes = graphShapes(width, height, size, entry.habits)
  else shapes = calendarShapes(width, height, size, firstDay, entry.habits)
  return { width, height, shapes }
}
