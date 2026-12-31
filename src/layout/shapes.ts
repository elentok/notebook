/** All places and sizes are in mm, from the top left. Colours are black or grey. */

/** Degrees clockwise. Left out when upright. */
export type Angle = 90 | 180 | 270

export type Shape =
  | {
      type: "line"
      x1: number
      y1: number
      x2: number
      y2: number
      width: number
      color: string
    }
  | {
      type: "rect"
      x: number
      y: number
      width: number
      height: number
      fill?: string
      stroke?: string
      strokeWidth?: number
      /** Of the corners. Left out when square. */
      radius?: number
    }
  /** `x`, `y` is where the baseline starts; the words turn around it. */
  | {
      type: "text"
      x: number
      y: number
      text: string
      size: number
      bold: boolean
      color: string
      angle?: Angle
    }
  /** The box is the space taken on the page, after any turn. */
  | {
      type: "image"
      x: number
      y: number
      width: number
      height: number
      src: string
      angle?: Angle
      /** Only the part of the image inside this rectangle shows. */
      clip?: Area
    }

export type Area = { x: number; y: number; width: number; height: number }

export type Drawing = { width: number; height: number; shapes: Shape[] }

export type Turn = "clockwise" | "counterclockwise"

/** The empty edge on every side of a page. */
export const MARGIN = 5

/** The grey of writing lines. */
export const RULE = "#a3a3a3"

export function row(width: number, y: number, weight = 0.15, color = RULE): Shape {
  return { type: "line", x1: MARGIN, y1: y, x2: width - MARGIN, y2: y, width: weight, color }
}

/** Moves a group `dx` to the right and `dy` down. */
export function moveShapes(shapes: Shape[], dx: number, dy: number): Shape[] {
  const area = <T extends { x: number; y: number }>(box: T): T => ({
    ...box,
    x: box.x + dx,
    y: box.y + dy,
  })

  return shapes.map((shape) => {
    if (shape.type === "line") {
      const { x1, y1, x2, y2 } = shape
      return { ...shape, x1: x1 + dx, y1: y1 + dy, x2: x2 + dx, y2: y2 + dy }
    }
    if (shape.type === "image" && shape.clip) return { ...area(shape), clip: area(shape.clip) }
    return area(shape)
  })
}

/**
 * Turns a group that fills `box` from 0, 0. The result fills the same box with its width and height
 * swapped, also from 0, 0.
 */
export function turnShapes(
  shapes: Shape[],
  turn: Turn,
  box: { width: number; height: number },
): Shape[] {
  const clockwise = turn === "clockwise"
  const point = (x: number, y: number): [number, number] =>
    clockwise ? [box.height - y, x] : [y, box.width - x]
  const angle = (from: Angle | undefined) =>
    (((from ?? 0) + (clockwise ? 90 : 270)) % 360 || undefined) as Angle | undefined

  const area = ({ x, y, width, height }: Area): Area => {
    // The corner that ends up top left.
    const [left, top] = clockwise ? point(x, y + height) : point(x + width, y)
    return { x: left, y: top, width: height, height: width }
  }

  return shapes.map((shape) => {
    if (shape.type === "line") {
      const [x1, y1] = point(shape.x1, shape.y1)
      const [x2, y2] = point(shape.x2, shape.y2)
      return { ...shape, x1, y1, x2, y2 }
    }
    if (shape.type === "text") {
      const [x, y] = point(shape.x, shape.y)
      return { ...shape, x, y, angle: angle(shape.angle) }
    }
    if (shape.type === "rect") return { ...shape, ...area(shape) }
    const clip = shape.clip && area(shape.clip)
    return { ...shape, ...area(shape), angle: angle(shape.angle), ...(clip && { clip }) }
  })
}
