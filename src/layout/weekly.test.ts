import { describe, expect, it } from "vitest"
import type { Notebook, Size } from "../notebook/types"
import { measureText } from "./font"
import { layoutPage } from "./page"

function week(size: Size, start: string) {
  const entry = { id: "w", kind: "week", start } as const
  const page = (number: number) => layoutPage({ size } as Notebook, { number, entry })
  return { left: page(2), right: page(3) }
}

type Page = ReturnType<typeof week>["left"]

const lines = (page: Page) => page.shapes.filter((shape) => shape.type === "line")
const texts = (page: Page) => page.shapes.filter((shape) => shape.type === "text")
const words = (page: Page) => texts(page).map((text) => text.text)

describe("weekly spread", () => {
  it.each([
    // size, block tops, bottom of the last block
    ["a6", [11, 41, 71, 101], 141],
    ["a7", [11, 31, 51, 71], 96],
    ["field-notes", [11, 41, 71, 101], 131],
    ["passport", [11, 36, 61, 86], 116],
  ] as const)("on %s places four blocks on each page inside the margin", (size, tops, bottom) => {
    const { left, right } = week(size, "2026-12-28")

    for (const page of [left, right]) {
      const rows = lines(page).filter((line) => line.color === "#a3a3a3")
      const rowYs = Array.from({ length: (bottom - 11) / 5 + 1 }, (_, i) => 11 + i * 5)
      expect(rows.map((line) => line.y1)).toEqual(rowYs)
      const blockTops = lines(page).filter((line) => line.color === "#444")
      expect(blockTops.map((line) => line.y1)).toEqual(tops)
      expect(blockTops.map((line) => line.width)).toEqual([0.3, 0.3, 0.3, 0.3])

      for (const line of lines(page)) {
        expect([line.x1, line.x2, line.y2]).toEqual([5, page.width - 5, line.y1])
        expect(line.y1).toBeGreaterThanOrEqual(5)
        expect(line.y1).toBeLessThanOrEqual(page.height - 5)
      }
      for (const text of texts(page)) {
        expect(text.x).toBe(5)
        expect(text.y - text.size).toBeGreaterThanOrEqual(5)
        expect(text.y).toBeLessThanOrEqual(page.height - 5)
        expect(text.x + measureText(text.text, text.size, text.bold)).toBeLessThanOrEqual(
          page.width - 5,
        )
      }
    }

    const label = (top: number) => ({ y: top + 3.9, size: 3.2, bold: true, color: "#222" })
    expect(texts(left)).toMatchObject([
      { text: "28 Dec – 3 Jan 2027", y: 9, size: 3.6, bold: true, color: "#222" },
      ...tops.map(label),
    ])
    expect(texts(right)).toMatchObject(tops.map(label))
    expect(words(right)[3]).toBe("Notes")
  })

  it.each([
    ["inside a month", "2027-01-04", "4 – 10 Jan 2027"],
    ["across months", "2027-01-26", "26 Jan – 1 Feb 2027"],
    ["across years", "2026-12-28", "28 Dec – 3 Jan 2027"],
  ])("names a week %s on the left page only", (_, start, name) => {
    const { left, right } = week("a6", start)

    expect(words(left)[0]).toBe(name)
    expect(words(right)).not.toContain(name)
  })

  it.each([
    ["Monday", "2026-12-28", ["Mon 28", "Tue 29", "Wed 30", "Thu 31"], ["Fri 1", "Sat 2", "Sun 3"]],
    [
      "Sunday",
      "2026-12-27",
      ["Sun 27", "Mon 28", "Tue 29", "Wed 30"],
      ["Thu 31", "Fri 1", "Sat 2"],
    ],
  ])("counts the days of a %s week from its start", (_, start, leftDays, rightDays) => {
    const { left, right } = week("passport", start)

    expect(words(left).slice(1)).toEqual(leftDays)
    expect(words(right)).toEqual([...rightDays, "Notes"])
  })
})
