import { describe, expect, it } from "vitest"
import { MAX_COVER_BOX_LENGTH } from "../notebook/limits"
import { SIZES } from "../notebook/sizes"
import type { CoverSettings, Notebook, Size } from "../notebook/types"
import { layoutCover, type Picture } from "./cover"
import { measureText } from "./font"

const SIZE_NAMES = ["a6", "a7", "field-notes", "passport"] as const

function cover(size: Size, settings: Partial<CoverSettings> = {}, picture: Picture | null = null) {
  const all = { name: "Summer", date: "2027", x: 0, y: 0, zoom: 1, ...settings }
  const drawing = layoutCover({ size, name: "Notebook", cover: all } as Notebook, picture)
  return {
    ...drawing,
    rects: drawing.shapes.filter((shape) => shape.type === "rect"),
    lines: drawing.shapes.filter((shape) => shape.type === "line"),
    images: drawing.shapes.filter((shape) => shape.type === "image"),
    texts: drawing.shapes
      .filter((shape) => shape.type === "text")
      .map((text) => ({ ...text, length: measureText(text.text, text.size, text.bold) })),
  }
}

/** The label of a page W wide and H high. */
function label(width: number, height: number) {
  const w = 0.76 * width
  return { x: width + (width - w) / 2, y: 0.18 * height, width: w, height: 0.22 * height }
}

describe.each(SIZE_NAMES)("cover on %s", (size) => {
  const { width: W, height: H } = SIZES[size]
  const box = label(W, H)
  const staples = [0.25, 0.75].map((f) => ({
    x1: W,
    y1: H * f - 2.5,
    x2: W,
    y2: H * f + 2.5,
    width: 0.6,
    color: "#999",
  }))

  it("is white and two pages wide without a picture", () => {
    const drawing = cover(size)

    expect(drawing).toMatchObject({ width: 2 * W, height: H })
    expect(drawing.images).toEqual([])
    expect(drawing.rects[0]).toEqual({
      type: "rect",
      x: -3,
      y: -3,
      width: 2 * W + 6,
      height: H + 6,
      fill: "#fff",
    })
  })

  it("places a rounded label across the front", () => {
    expect(cover(size).rects.slice(1)).toEqual([
      {
        type: "rect",
        ...box,
        radius: (2 * W) / 105,
        fill: "#fff",
        stroke: "#333",
        strokeWidth: 1,
      },
    ])
  })

  it("leaves the label out when it is hidden, and keeps the staple marks", () => {
    const drawing = cover(size, { hideLabel: true })

    expect(drawing.rects).toHaveLength(1)
    expect(drawing.texts).toEqual([])
    expect(drawing.lines).toMatchObject(staples)
    // Empty words leave no grey lines either.
    expect(cover(size, { hideLabel: true, name: "", date: "" }).lines).toMatchObject(staples)
  })

  it("centres the cover's name and date in the label", () => {
    const { texts } = cover(size)

    expect(texts).toMatchObject([
      {
        text: "Summer",
        y: box.y + 0.48 * box.height,
        size: expect.closeTo((8 * W) / 105),
        bold: true,
      },
      {
        text: "2027",
        y: box.y + 0.82 * box.height,
        size: expect.closeTo((5 * W) / 105),
        bold: false,
      },
    ])
    expect(texts.map((text) => text.color)).toEqual(["#111", "#333"])
    for (const text of texts) expect(text.x + text.length / 2).toBeCloseTo(1.5 * W)
  })

  it("shrinks words that do not fit the label", () => {
    const long = "W".repeat(MAX_COVER_BOX_LENGTH)
    const { texts } = cover(size, { name: long, date: long })

    expect(texts).toHaveLength(2)
    for (const text of texts) {
      expect(text.length).toBeCloseTo(box.width - 6)
      expect(text.x).toBeCloseTo(box.x + 3)
    }
  })

  it.each(["", "   "])("prints lines to write on for the words %j", (empty) => {
    const drawing = cover(size, { name: empty, date: empty })
    const name = box.y + 0.48 * box.height
    const date = box.y + 0.82 * box.height
    const style = { type: "line", width: 0.3, color: "#9a9a9a" }

    expect(drawing.texts).toEqual([])
    expect(drawing.lines.slice(0, -2)).toEqual([
      { ...style, x1: box.x + 5, y1: name, x2: box.x + box.width - 5, y2: name },
      { ...style, x1: box.x + 12, y1: date, x2: box.x + box.width - 12, y2: date },
    ])
  })

  it("marks the staples on the fold, with no fold line or cut lines", () => {
    const drawing = cover(size)

    expect(drawing.lines).toMatchObject(staples)
    expect(drawing.lines).toHaveLength(2)
    expect(drawing.rects.filter((rect) => rect.stroke)).toHaveLength(1)
  })

  describe.each([
    ["wide", { width: 4000, height: 1000, src: "data:wide" }],
    ["tall", { width: 1000, height: 4000, src: "blob:tall" }],
  ])("with a %s picture", (_, picture) => {
    const area = { x: -3, y: -3, width: 2 * W + 6, height: H + 6 }

    it("centres it on the fold, under the label, clipped to the overrun", () => {
      const drawing = cover(size, {}, picture)

      expect(drawing.images).toMatchObject([{ src: picture.src, clip: area }])
      const [image] = drawing.images
      expect(image.x + image.width / 2).toBeCloseTo(W)
      expect(image.y + image.height / 2).toBeCloseTo(H / 2)
      expect(image.width / image.height).toBeCloseTo(picture.width / picture.height)
      expect(drawing.shapes.indexOf(image)).toBe(1)
    })

    it.each([1, 2.5])("leaves no blank area at zoom %d", (zoom) => {
      const scale = Math.max(area.width / picture.width, area.height / picture.height) * zoom
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          const { images } = cover(size, { x, y, zoom }, picture)

          expect(images).toHaveLength(1)
          const [image] = images
          expect(image.width).toBeCloseTo(picture.width * scale)
          // A higher x shows more of the right side, so the picture moves left.
          if (x === -1) expect(image.x).toBeCloseTo(area.x)
          else expect(image.x + image.width).toBeCloseTo(area.x + area.width)
          if (y === -1) expect(image.y).toBeCloseTo(area.y)
          else expect(image.y + image.height).toBeCloseTo(area.y + area.height)
        }
      }
    })
  })
})
