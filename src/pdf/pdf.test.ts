import { Duplex, PDFDict, PDFDocument, PDFName, PrintScaling } from "@cantoo/pdf-lib"
import { getDocument, OPS, Util, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs"
import { describe, expect, it } from "vitest"
import type { Picture } from "../layout/cover"
import { measureText } from "../layout/font"
import { layoutCoverSheet, layoutSheet } from "../layout/sheets"
import type { Drawing } from "../layout/shapes"
import type { Notebook, PageEntry, Size } from "../notebook/types"
import { makeCoverPdf, makePagesPdf } from "./pdf"

const SIZE_NAMES = ["a6", "a7", "field-notes", "passport"] as const

/** An 8 by 6 JPEG of one colour. */
const JPEG =
  "/9j/4AAQSkZJRgABAQAASABIAAD/4QBMRXhpZgAATU0AKgAAAAgAAYdpAAQAAAABAAAAGgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAAACKADAAQAAAABAAAABgAAAAD/7QA4UGhvdG9zaG9wIDMuMAA4QklNBAQAAAAAAAA4QklNBCUAAAAAABDUHYzZjwCyBOmACZjs+EJ+/8AAEQgABgAIAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/bAEMAAgICAgICAwICAwUDAwMFBgUFBQUGCAYGBgYGCAoICAgICAgKCgoKCgoKCgwMDAwMDA4ODg4ODw8PDw8PDw8PD//bAEMBAgICBAQEBwQEBxALCQsQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEP/dAAQAAf/aAAwDAQACEQMRAD8A5Oiiiv5PP7sP/9k="
const PICTURE: Picture = { width: 8, height: 6, src: `data:image/jpeg;base64,${JPEG}` }

function graph(name: string, month = "2027-01"): PageEntry {
  const habit = { name, month, scale: null }
  return { id: name, kind: "graph", habits: [habit, habit, habit] }
}

function notebook(size: Size, pages: PageEntry[], cover = { name: "Summer", date: "2027" }) {
  return {
    size,
    firstDay: "monday",
    pages,
    cover: { ...cover, x: 0, y: 0, zoom: 1 },
  } as Notebook
}

/** One page of each kind, with typed words. */
const MIXED: PageEntry[] = [
  graph("Zażółć gęślą"),
  { id: "w", kind: "week", start: "2027-01-25" },
  {
    id: "c",
    kind: "calendar",
    habits: Array.from({ length: 6 }, () => ({ name: "Ærø brûlée", month: "2027-02" })) as never,
  },
  { id: "l", kind: "lined" },
]

type Line = { from: [number, number]; to: [number, number]; color: string }
type Text = { text: string; x: number; y: number; angle: number; size: number }
type Box = { x1: number; y1: number; x2: number; y2: number }
type Page = { lines: Line[]; texts: Text[]; ink: Box[]; images: Box[] }

const mm = (points: number) => (points * 25.4) / 72

/** Everything painted on every page, in mm from the top left. */
async function read(bytes: Uint8Array): Promise<Page[]> {
  const task = getDocument({ data: bytes.slice(), verbosity: VerbosityLevel.ERRORS })
  const doc = await task.promise
  const pages: Page[] = []
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number)
    const height = page.view[3]!
    const { fnArray, argsArray } = await page.getOperatorList()
    const read: Page = { lines: [], texts: [], ink: [], images: [] }
    let state = {
      ctm: [1, 0, 0, 1, 0, 0],
      text: [1, 0, 0, 1, 0, 0],
      size: 0,
      color: "",
      clip: null as Box | null,
    }
    const stack: (typeof state)[] = []
    let path: Box | null = null
    const point = (matrix: number[], x: number, y: number): [number, number] => {
      const p = [x, y]
      Util.applyTransform(p, matrix)
      return [mm(p[0]!), mm(height - p[1]!)]
    }
    const box = (matrix: number[], [x1, y1, x2, y2]: ArrayLike<number> & Iterable<number>) => {
      const corners = [
        point(matrix, x1!, y1!),
        point(matrix, x1!, y2!),
        point(matrix, x2!, y1!),
        point(matrix, x2!, y2!),
      ]
      const xs = corners.map(([x]) => x)
      const ys = corners.map(([, y]) => y)
      return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
    }

    fnArray.forEach((fn, i) => {
      const args = argsArray[i]
      if (fn === OPS.save) stack.push({ ...state })
      else if (fn === OPS.restore) state = stack.pop()!
      else if (fn === OPS.transform) state.ctm = Util.transform(state.ctm, args)
      else if (fn === OPS.setStrokeRGBColor) state.color = args[0]
      else if (fn === OPS.setFont) state.size = args[1]
      else if (fn === OPS.setTextMatrix) state.text = Array.from(args[0] as ArrayLike<number>)
      else if (fn === OPS.clip || fn === OPS.eoClip) state.clip = path
      else if (fn === OPS.constructPath) {
        const [paint, [data], bounds] = args
        if (bounds) path = box(state.ctm, bounds)
        if (paint === OPS.endPath) return
        read.ink.push(path!)
        // A line is moveTo x y (which pdf-lib writes twice), lineTo x y.
        if (paint === OPS.stroke && data.length === 9 && data[3] === 0 && data[6] === 1) {
          const from = point(state.ctm, data[4], data[5])
          const to = point(state.ctm, data[7], data[8])
          read.lines.push({ from, to, color: state.color })
        }
      } else if (fn === OPS.showText) {
        const glyphs = (args[0] as { unicode: string; width: number }[]).filter((g) => g.unicode)
        const matrix = Util.transform(state.ctm, state.text)
        const [x, y] = point(matrix, 0, 0)
        const [ax, ay] = point(matrix, 1, 0)
        const angle = (Math.round((Math.atan2(ay - y, ax - x) * 180) / Math.PI) + 360) % 360
        const length = (glyphs.reduce((sum, g) => sum + g.width, 0) / 1000) * state.size
        const text = glyphs.map((g) => g.unicode).join("")
        read.texts.push({ text, x, y, angle, size: mm(state.size) })
        // Digits and most letters end on the baseline.
        const tail = /[gjpqyQęąç,;()]/.test(text) ? 0.22 : 0.02
        read.ink.push(box(matrix, [0, -tail * state.size, length, 0.75 * state.size]))
      } else if (fn === OPS.paintImageXObject) {
        const image = box(state.ctm, [0, 0, 1, 1])
        const clip = state.clip ?? image
        read.images.push(image)
        read.ink.push({
          x1: Math.max(image.x1, clip.x1),
          y1: Math.max(image.y1, clip.y1),
          x2: Math.min(image.x2, clip.x2),
          y2: Math.min(image.y2, clip.y2),
        })
      }
    })
    pages.push(read)
  }
  await task.destroy()
  return pages
}

// The nudge keeps a value such as 58.25, read back a hair lower, from rounding the other way.
const round = (value: number) => Math.round(value * 10 + 0.01) / 10 + 0

const lineKey = ({ from, to, color }: Line) => `${[...from, ...to].map(round)} ${color}`
const textKey = ({ text, x, y, angle, size }: Text) => `${text} ${[x, y, size].map(round)} ${angle}`

/** The page holds the drawing's words and lines, where the drawing has them. */
function expectDrawn(page: Page, drawing: Drawing) {
  const lines: Line[] = []
  const texts: Text[] = []
  for (const shape of drawing.shapes) {
    if (shape.type === "line") {
      const long = (color: string) =>
        color.length === 4 ? `#${[...color.slice(1)].map((c) => c + c).join("")}` : color
      lines.push({
        from: [shape.x1, shape.y1],
        to: [shape.x2, shape.y2],
        color: long(shape.color),
      })
    } else if (shape.type === "text") texts.push({ ...shape, angle: shape.angle ?? 0 })
  }
  expect(page.lines.map(lineKey).sort()).toEqual(lines.map(lineKey).sort())
  expect(page.texts.map(textKey).sort()).toEqual(texts.map(textKey).sort())
}

function nearEdge(page: Page, width: number, height: number): Box[] {
  const slack = 0.01
  return page.ink.filter(
    ({ x1, y1, x2, y2 }) =>
      x1 < 5 - slack || y1 < 5 - slack || x2 > width - 5 + slack || y2 > height - 5 + slack,
  )
}

async function setup(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes)
  const preferences = doc.catalog.getViewerPreferences()
  return {
    sizes: doc.getPages().map((page) => {
      const { width, height } = page.getSize()
      return [Math.round(mm(width)), Math.round(mm(height))]
    }),
    duplex: preferences?.getDuplex(),
    scaling: preferences?.getPrintScaling(),
    fontsPerPage: doc.getPages().map((page) => {
      const fonts = page.node.Resources()?.lookup(PDFName.of("Font"))
      return fonts instanceof PDFDict ? fonts.keys().length : 0
    }),
  }
}

/** The top left corner of each strip on a front, and the size of one page. */
const SHEETS: Record<Size, { page: [number, number]; strips: [number, number][] }> = {
  a6: {
    page: [105, 148],
    strips: [
      [0, 0.5],
      [0, 148.5],
    ],
  },
  "field-notes": {
    page: [89, 140],
    strips: [
      [16, 8.5],
      [16, 148.5],
    ],
  },
  passport: {
    page: [89, 124],
    strips: [
      [16, 24.5],
      [16, 148.5],
    ],
  },
  a7: {
    page: [74, 105],
    strips: [
      [0, 0.5],
      [105, 0.5],
      [0, 148.5],
      [105, 148.5],
    ],
  },
}

/** For each place on a sheet side, which pages' names are inside it and how they are turned. */
function placesOf(page: Page, size: Size, side: "front" | "back"): string[] {
  const [width, height] = SHEETS[size].page
  const turned = size === "a7"
  const front = side === "front"
  return SHEETS[size].strips.flatMap(([x, y]) => {
    // The long edge flip swaps the two columns of an A7 sheet.
    const left = turned && !front ? 105 - x : x
    // The left page of the strip first. A turned one is as wide as the page is tall.
    const halves: [number, number, number, number][] = turned
      ? (front ? [0, width] : [width, 0]).map((down) => [left, y + down, height, width])
      : [0, width].map((across) => [left + across, y, width, height])
    return halves.map(([x0, y0, w, h]) => {
      const names = page.texts
        .filter((t) => /^p\d+$/.test(t.text))
        .filter((t) => t.x > x0 && t.x < x0 + w && t.y > y0 && t.y < y0 + h)
        .map((t) => `${t.text}@${t.angle}`)
      return [...new Set(names)].join()
    })
  })
}

describe.each(SIZE_NAMES)("pages PDF on %s", (size) => {
  it.each([4, 12, 172])(
    "puts %i pages in strip order, each back behind its front",
    async (count) => {
      const pages = Array.from({ length: count }, (_, i) => graph(`p${i + 1}`))
      const bytes = await makePagesPdf(notebook(size, pages))

      const read_ = await read(bytes)
      const perSheet = SHEETS[size].strips.length
      const sheets = Math.ceil(count / 4 / perSheet)
      expect(read_).toHaveLength(2 * sheets)

      read_.forEach((page, index) => {
        const front = index % 2 === 0
        const angle = size !== "a7" ? 0 : front ? 90 : 270
        const expected = SHEETS[size].strips.flatMap((_, slot) => {
          const i = Math.floor(index / 2) * perSheet + slot
          if (i >= count / 4) return ["", ""]
          const pair = front ? [count - 2 * i, 2 * i + 1] : [2 * i + 2, count - 2 * i - 1]
          return pair.map((n) => `p${n}@${angle}`)
        })
        expect(placesOf(page, size, front ? "front" : "back")).toEqual(expected)
        expect(page.lines.some(({ color }) => color === "#555555")).toBe(front)
        expect(nearEdge(page, 210, 297)).toEqual([])
      })
    },
  )

  it("draws the sheet layout on A4 portrait pages, preset for two sides", async () => {
    const book = notebook(size, MIXED)
    const bytes = await makePagesPdf(book)

    const { sizes, duplex, scaling, fontsPerPage } = await setup(bytes)
    const pages = await read(bytes)

    expect(sizes.length).toBeGreaterThanOrEqual(2)
    expect(sizes).toEqual(sizes.map(() => [210, 297]))
    expect(duplex).toBe(Duplex.DuplexFlipLongEdge)
    expect(scaling).toBe(PrintScaling.None)
    expect(Math.max(...fontsPerPage)).toBe(2)
    pages.forEach((page, index) => {
      expectDrawn(page, layoutSheet(book, Math.floor(index / 2), index % 2 ? "back" : "front"))
      expect(nearEdge(page, 210, 297)).toEqual([])
    })
    const words = pages.flatMap((page) => page.texts.map((t) => t.text))
    expect(words).toEqual(expect.arrayContaining(["Zażółć gęślą", "Ærø brûlée"]))
    expect(words.some((word) => word.includes("–"))).toBe(true)
  })
})

describe("backup font", () => {
  // A6 names are upright; A7 ones are turned a quarter, each way.
  it.each(["a6", "a7"] as const)("draws each run after the one before it on %s", async (size) => {
    const book = notebook(size, [graph("Trip Ждун"), graph("p2"), graph("p3"), graph("p4")])

    const pages = await read(await makePagesPdf(book))

    let found = 0
    pages.forEach((page) => {
      page.texts.forEach((first, i) => {
        if (first.text !== "Trip ") return
        const next = page.texts[i + 1]!
        const along = measureText(first.text, first.size, true)
        const turn = (first.angle * Math.PI) / 180
        expect(next.text).toBe("Ждун")
        expect(next.angle).toBe(first.angle)
        expect(next.x).toBeCloseTo(first.x + along * Math.cos(turn), 2)
        expect(next.y).toBeCloseTo(first.y + along * Math.sin(turn), 2)
        found++
      })
    })
    expect(found).toBe(3)
  })
})

describe("font embedding", () => {
  it("embeds only the letters used", async () => {
    const pages = Array.from({ length: 8 }, (_, i) => graph(`p${i + 1}`))

    const bytes = await makePagesPdf(notebook("a6", pages))

    expect((await setup(bytes)).sizes).toHaveLength(2)
    // About 25 KB with subsets and 590 KB with the full fonts.
    expect(bytes.length).toBeGreaterThan(5_000)
    expect(bytes.length).toBeLessThan(100_000)
  })
})

describe.each(SIZE_NAMES)("cover PDF on %s", (size) => {
  it.each([
    ["a picture", PICTURE],
    ["no picture", null],
  ])("draws one A4 landscape page with %s", async (_, picture) => {
    const book = notebook(size, [], { name: "Łódź summer", date: "June – July" })

    const bytes = await makeCoverPdf(book, picture)

    const { sizes, duplex, scaling, fontsPerPage } = await setup(bytes)
    const pages = await read(bytes)
    expect(sizes).toEqual([[297, 210]])
    expect(duplex).toBe(Duplex.Simplex)
    expect(scaling).toBe(PrintScaling.None)
    expect(fontsPerPage).toEqual([2])
    const drawing = layoutCoverSheet(book, picture)
    expectDrawn(pages[0]!, drawing)
    expect(pages[0]!.texts.map((t) => t.text).sort()).toEqual(["June – July", "Łódź summer"])
    expect(nearEdge(pages[0]!, 297, 210)).toEqual([])

    const jpeg = Buffer.from(JPEG, "base64")
    expect(Buffer.from(bytes).includes(jpeg)).toBe(picture !== null)
    const image = drawing.shapes.find((shape) => shape.type === "image")
    const expected = image
      ? [[image.x, image.y, image.x + image.width, image.y + image.height]]
      : []
    expect(pages[0]!.images.map(({ x1, y1, x2, y2 }) => [x1, y1, x2, y2].map(round))).toEqual(
      expected.map((box) => box.map(round)),
    )
  })
})
