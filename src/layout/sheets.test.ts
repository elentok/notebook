import { describe, expect, it } from "vitest"
import { bookPages } from "../notebook/pages"
import type { Notebook, PageEntry, Size } from "../notebook/types"
import { addDays } from "../notebook/week"
import { layoutCover, type Picture } from "./cover"
import { measureText } from "./font"
import { layoutPage } from "./page"
import type { Shape } from "./shapes"
import { layoutCoverSheet, layoutSheet, type Side, sheetPages } from "./sheets"

const SIZE_NAMES = ["a6", "a7", "field-notes", "passport"] as const

/** Where each strip and mark of a size goes on the front of an A4 portrait sheet. */
const SHEETS: Record<
  Size,
  {
    page: { width: number; height: number }
    strips: [number, number][]
    cuts: { x: number[]; y: number[] }
    /** Where the corner marks start and end, along the cut lines that run down and across. */
    corners: { down: [number, number][]; across: [number, number][] }
    /** Where the two fold marks of each strip start, along the fold. */
    folds: [number, number][]
  }
> = {
  a6: {
    page: { width: 105, height: 148 },
    strips: [
      [0, 0.5],
      [0, 148.5],
    ],
    cuts: { x: [], y: [148.5] },
    // The one cut runs from edge to edge, so its corners are too close to the edge.
    corners: { down: [], across: [] },
    folds: [
      [5, 143.5],
      [148.5, 287],
    ],
  },
  "field-notes": {
    page: { width: 89, height: 140 },
    strips: [
      [16, 8.5],
      [16, 148.5],
    ],
    cuts: { x: [16, 194], y: [8.5, 148.5, 288.5] },
    corners: {
      down: [
        [8.5, 13.5],
        [143.5, 148.5],
        [148.5, 153.5],
        [283.5, 288.5],
      ],
      across: [
        [16, 21],
        [189, 194],
      ],
    },
    folds: [
      [8.5, 143.5],
      [148.5, 283.5],
    ],
  },
  passport: {
    page: { width: 89, height: 124 },
    strips: [
      [16, 24.5],
      [16, 148.5],
    ],
    cuts: { x: [16, 194], y: [24.5, 148.5, 272.5] },
    corners: {
      down: [
        [24.5, 29.5],
        [143.5, 148.5],
        [148.5, 153.5],
        [267.5, 272.5],
      ],
      across: [
        [16, 21],
        [189, 194],
      ],
    },
    folds: [
      [24.5, 143.5],
      [148.5, 267.5],
    ],
  },
  a7: {
    page: { width: 74, height: 105 },
    strips: [
      [0, 0.5],
      [105, 0.5],
      [0, 148.5],
      [105, 148.5],
    ],
    cuts: { x: [105], y: [148.5] },
    corners: {
      down: [
        [5, 5.5],
        [143.5, 148.5],
        [148.5, 153.5],
        [291.5, 292],
      ],
      across: [
        [100, 105],
        [105, 110],
      ],
    },
    folds: [
      [5, 100],
      [105, 200],
      [5, 100],
      [105, 200],
    ],
  },
}

/** A graph page whose habits carry `name`, so it can be told from the others. */
function graph(name: string): PageEntry {
  const habit = { name, month: "2027-01", scale: null }
  return { id: name, kind: "graph", habits: [habit, habit, habit] }
}

function notebook(size: Size, pages: PageEntry[]): Notebook {
  const cover = { name: "Summer", date: "2027", x: 0, y: 0, zoom: 1 }
  return { size, firstDay: "monday", pages, cover } as Notebook
}

/** Pages that make a book of `count` pages, all of them different but the fillers. */
function entries(count: 4 | 12 | 172): PageEntry[] {
  if (count !== 172) return Array.from({ length: count }, (_, i) => graph(`p${i + 1}`))
  // 43 weeks and 42 habit pages in turns.
  return Array.from({ length: 85 }, (_, i): PageEntry => {
    if (i % 2 === 1) return graph(`p${i}`)
    return { id: `w${i}`, kind: "week", start: addDays("2027-01-04", (i / 2) * 7) }
  })
}

function line(x1: number, y1: number, x2: number, y2: number): Shape {
  return { type: "line", x1, y1, x2, y2, width: 0.2, color: "#555" }
}

/** A page's shapes with the page's place on the sheet starting at `left`, `top`. */
function placed(
  shapes: Shape[],
  page: { width: number; height: number },
  left: number,
  top: number,
  turn: 0 | 90 | 270,
): Shape[] {
  const point = (x: number, y: number) => {
    if (turn === 90) return { x: left + page.height - y, y: top + x }
    if (turn === 270) return { x: left + y, y: top + page.width - x }
    return { x: left + x, y: top + y }
  }
  return shapes.map((shape): Shape => {
    if (shape.type === "line") {
      const from = point(shape.x1, shape.y1)
      const to = point(shape.x2, shape.y2)
      return { ...shape, x1: from.x, y1: from.y, x2: to.x, y2: to.y }
    }
    if (shape.type === "text") {
      const angle = (((shape.angle ?? 0) + turn) % 360 || undefined) as 90 | 270 | undefined
      return { ...shape, ...point(shape.x, shape.y), angle }
    }
    const a = point(shape.x, shape.y)
    const b = point(shape.x + shape.width, shape.y + shape.height)
    const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) }
    return { ...shape, ...box, width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) }
  })
}

/** Everything a sheet side should hold, worked out from the sheet rules. */
function expected(book: Notebook, sheetIndex: number, side: Side): Shape[] {
  const { page, strips, cuts, corners, folds } = SHEETS[book.size]
  const pages = bookPages(book)
  const turned = book.size === "a7"
  const front = side === "front"
  const shapes: Shape[] = []
  if (front) {
    for (const x of cuts.x) shapes.push(line(x, 5, x, 10), line(x, 287, x, 292))
    for (const y of cuts.y) shapes.push(line(5, y, 10, y), line(200, y, 205, y))
    for (const x of cuts.x) shapes.push(...corners.down.map(([a, b]) => line(x, a, x, b)))
    for (const y of cuts.y) shapes.push(...corners.across.map(([a, b]) => line(a, y, b, y)))
  }
  strips.forEach(([x, y], slot) => {
    const i = sheetIndex * strips.length + slot
    if (i >= pages.length / 4) return
    const n = pages.length
    const [leftPage, rightPage] = front ? [n - 2 * i, 2 * i + 1] : [2 * i + 2, n - 2 * i - 1]
    // The long edge flip swaps the two columns.
    const left = turned && !front ? 105 - x : x
    const add = (number: number, down: number, across: number, turn: 0 | 90 | 270) => {
      const { shapes: content } = layoutPage(book, pages[number - 1]!)
      shapes.push(...placed(content, page, left + across, y + down, turn))
    }
    if (!turned) {
      add(leftPage, 0, 0, 0)
      add(rightPage, 0, page.width, 0)
    } else {
      add(leftPage, front ? 0 : page.width, 0, front ? 90 : 270)
      add(rightPage, front ? page.width : 0, 0, front ? 90 : 270)
    }
    if (!front) return
    const [first, last] = folds[slot]!
    const number = {
      type: "text",
      text: `${i + 1}`,
      size: 2.5,
      bold: false,
      color: "#555",
    } as const
    if (turned) {
      const fold = y + page.width
      shapes.push(line(first, fold, first + 5, fold), line(last, fold, last + 5, fold))
      shapes.push({ ...number, x: first + 1.6, y: fold + 2, angle: 90 })
    } else {
      const fold = x + page.width
      shapes.push(line(fold, first, fold, first + 5), line(fold, last, fold, last + 5))
      shapes.push({ ...number, x: fold + 2, y: first + 3.4 })
    }
  })
  return shapes
}

/** The shapes in a fixed order, with rounding noise taken out. */
function comparable(shapes: Shape[]): string[] {
  return shapes
    .map((shape) =>
      JSON.stringify(
        Object.fromEntries(Object.entries(shape).sort(([a], [b]) => a.localeCompare(b))),
        (_, value) => (typeof value === "number" ? Math.round(value * 1000) / 1000 : value),
      ),
    )
    .sort()
}

/** The corners of the space a shape's ink takes. */
function ink(shape: Shape): [number, number][] {
  if (shape.type === "line") {
    return [
      [shape.x1, shape.y1],
      [shape.x2, shape.y2],
    ]
  }
  if (shape.type === "text") {
    const length = measureText(shape.text, shape.size, shape.bold)
    const radians = ((shape.angle ?? 0) * Math.PI) / 180
    return [
      [shape.x, shape.y],
      [shape.x + length * Math.cos(radians), shape.y + length * Math.sin(radians)],
    ]
  }
  const box = shape.type === "image" ? (shape.clip ?? shape) : shape
  return [
    [box.x, box.y],
    [box.x + box.width, box.y + box.height],
  ]
}

function outside(shapes: Shape[], x1: number, y1: number, x2: number, y2: number): Shape[] {
  const slack = 0.001
  return shapes.filter((shape) =>
    ink(shape).some(
      ([x, y]) => x < x1 - slack || y < y1 - slack || x > x2 + slack || y > y2 + slack,
    ),
  )
}

describe.each(SIZE_NAMES)("sheets on %s", (size) => {
  it.each([4, 12, 172] as const)("puts %i pages in order, with marks on the fronts", (count) => {
    const book = notebook(size, entries(count))
    expect(bookPages(book)).toHaveLength(count)
    const sheets = Math.ceil(count / 4 / SHEETS[size].strips.length)

    for (let sheet = 0; sheet < sheets; sheet++) {
      for (const side of ["front", "back"] as const) {
        const drawing = layoutSheet(book, sheet, side)

        expect(drawing).toMatchObject({ width: 210, height: 297 })
        expect(comparable(drawing.shapes)).toEqual(comparable(expected(book, sheet, side)))
        expect(outside(drawing.shapes, 5, 5, 205, 292)).toEqual([])
      }
    }
  })
})

it("gives the number and box of each page on a sheet side, none for an unused place", () => {
  const a6 = notebook("a6", entries(12))
  expect(sheetPages(a6, 0, "front").map(({ number, x, y }) => [number, x, y])).toEqual([
    [12, 0, 0.5],
    [1, 105, 0.5],
    [10, 0, 148.5],
    [3, 105, 148.5],
  ])
  expect(sheetPages(a6, 1, "back").map(({ number }) => number)).toEqual([6, 7])

  // A7 pages lie on their sides, and the fourth strip place is unused.
  const a7 = sheetPages(notebook("a7", entries(12)), 0, "back")
  expect(a7.map(({ number, x, y, width, height }) => [number, x, y, width, height])).toEqual([
    [2, 105, 74.5, 105, 74],
    [11, 105, 0.5, 105, 74],
    [4, 0, 74.5, 105, 74],
    [9, 0, 0.5, 105, 74],
    [6, 105, 222.5, 105, 74],
    [7, 105, 148.5, 105, 74],
  ])
})

/** The trim's top left corner and size on an A4 landscape sheet. */
const COVERS = {
  a6: { x: 43.5, y: 31, width: 210, height: 148 },
  a7: { x: 74.5, y: 52.5, width: 148, height: 105 },
  "field-notes": { x: 59.5, y: 35, width: 178, height: 140 },
  passport: { x: 59.5, y: 43, width: 178, height: 124 },
}

const PICTURE: Picture = { width: 400, height: 300, src: "photo" }

describe.each(SIZE_NAMES)("cover sheet on %s", (size) => {
  const { x, y, width, height } = COVERS[size]
  const [right, bottom] = [x + width, y + height]

  const marks = [
    // Both trim lines that run down, and the fold.
    ...[x, x + width / 2, right].flatMap((at) => [
      line(at, y - 8, at, y - 3),
      line(at, bottom + 3, at, bottom + 8),
    ]),
    ...[y, bottom].flatMap((at) => [
      line(x - 8, at, x - 3, at),
      line(right + 3, at, right + 8, at),
    ]),
    // On the trim lines, inward from each corner.
    ...[x, right].flatMap((at) => [line(at, y, at, y + 5), line(at, bottom - 5, at, bottom)]),
    ...[y, bottom].flatMap((at) => [line(x, at, x + 5, at), line(right - 5, at, right, at)]),
  ]

  it.each([
    ["a picture", PICTURE],
    ["no picture", null],
  ])("centres the cover with its marks, with %s", (_, picture) => {
    const book = notebook(size, [])
    const cover = layoutCover(book, picture).shapes.map((shape): Shape => {
      if (shape.type === "line") {
        return {
          ...shape,
          x1: shape.x1 + x,
          y1: shape.y1 + y,
          x2: shape.x2 + x,
          y2: shape.y2 + y,
        }
      }
      const moved = { ...shape, x: shape.x + x, y: shape.y + y }
      if (moved.type === "image") {
        moved.clip = { x: x - 3, y: y - 3, width: width + 6, height: height + 6 }
      }
      return moved
    })

    const drawing = layoutCoverSheet(book, picture)

    expect(drawing).toMatchObject({ width: 297, height: 210 })
    expect(comparable(drawing.shapes)).toEqual(comparable([...cover, ...marks]))
    const art = drawing.shapes.filter((shape) => !("color" in shape && shape.color === "#555"))
    expect(outside(art, x - 3, y - 3, right + 3, bottom + 3)).toEqual([])
    expect(outside(drawing.shapes, 5, 5, 292, 205)).toEqual([])
  })
})
