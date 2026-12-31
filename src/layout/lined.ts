import { MARGIN, row, type Shape } from "./shapes"

export function linedShapes(width: number, height: number): Shape[] {
  const shapes: Shape[] = []
  for (let y = 10; y <= height - MARGIN; y += 5) shapes.push(row(width, y))
  return shapes
}
