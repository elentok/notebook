import { describe, expect, it } from "vitest"
import type { GraphHabit, Notebook, Size } from "../notebook/types"
import { measureText } from "./font"
import { layoutPage } from "./page"

const SIZE_NAMES = ["a6", "a7", "field-notes", "passport"] as const

function graph(size: Size, habit: Partial<GraphHabit> = {}) {
  const one = { name: "Read", month: "2027-01", scale: 10, ...habit }
  const entry = { id: "g", kind: "graph", habits: [one, one, one] } as const
  const page = layoutPage({ size } as Notebook, {
    number: 2,
    entry: { ...entry, habits: [...entry.habits] },
  })
  const lines = page.shapes.filter((shape) => shape.type === "line")
  const texts = page.shapes
    .filter((shape) => shape.type === "text")
    .map((text) => ({ ...text, end: text.x + measureText(text.text, text.size, text.bold) }))
  return {
    ...page,
    lines,
    texts,
    across: lines.filter((line) => line.y1 === line.y2 && line.x1 === 10),
    upright: lines.filter((line) => line.x1 === line.x2),
    names: texts.filter((text) => text.bold),
    months: texts.filter((text) => text.size === 2.6),
    days: texts.filter((text) => text.size === 1.8),
    // Only the scale numbers end left of the plot.
    scale: texts.filter((text) => Math.abs(text.end - 9) < 0.001),
  }
}

const range = (length: number) => Array.from({ length }, (_, i) => i)

describe("habit graph page", () => {
  it.each([
    ["a6", 7, [5, 52.25, 99.5]],
    ["a7", 4, [5, 38.25, 71.5]],
    ["field-notes", 6, [5, 50.75, 96.5]],
    ["passport", 5, [5, 45.25, 85.5]],
  ] as const)("on %s places three blocks of %i rows inside the margin", (size, rows, tops) => {
    const page = graph(size)

    expect(page.across.map((line) => line.y1)).toEqual(
      tops.flatMap((top) => range(rows + 1).map((i) => top + 5.5 + i * 5)),
    )
    for (const [i, line] of page.across.entries()) {
      const zero = i % (rows + 1) === rows
      expect(line).toMatchObject({
        x2: page.width - 5,
        width: zero ? 0.2 : 0.15,
        color: zero ? "#777" : "#a3a3a3",
      })
    }
    expect(page.names).toMatchObject(
      tops.map((top) => ({ text: "Read", x: 5, y: top + 3.2, size: 3.2, color: "#222" })),
    )
    expect(page.months).toMatchObject(
      tops.map((top) => ({ text: "January 2027", y: top + 3.2, bold: false })),
    )
    for (const month of page.months) expect(month.end).toBeCloseTo(page.width - 5)

    for (const line of page.lines) {
      expect(Math.min(line.x1, line.y1)).toBeGreaterThanOrEqual(5)
      expect(line.x2).toBeLessThanOrEqual(page.width - 5)
      expect(line.y2).toBeLessThanOrEqual(page.height - 5)
    }
    for (const text of page.texts) {
      expect(text.x).toBeGreaterThanOrEqual(5)
      expect(text.y - text.size).toBeGreaterThanOrEqual(5 - 0.001)
      expect(text.end).toBeLessThanOrEqual(page.width - 5 + 0.001)
      expect(text.y).toBeLessThanOrEqual(page.height - 5)
    }
  })

  it.each(
    SIZE_NAMES.flatMap((size) => [[size, "2027-02", 28] as const, [size, "2027-01", 31] as const]),
  )("on %s gives %s one column for each of its %i days", (size, month, count) => {
    const page = graph(size, { month })
    const columns = page.upright.slice(0, count)
    const step = (page.width - 15) / count

    expect(page.upright).toHaveLength(3 * count)
    const plotBottom = page.across.find((line) => line.color === "#777")?.y1 as number
    for (const [i, line] of columns.entries()) {
      expect(line.x1).toBeCloseTo(10 + (i + 0.5) * step)
      expect(line).toMatchObject({
        y1: page.across[0].y1,
        y2: plotBottom,
        width: 0.12,
        color: (i + 1) % 5 === 0 ? "#777" : "#c4c4c4",
      })
    }

    const numbered = range(count)
      .map((i) => i + 1)
      .filter((day) => size === "a6" || day === 1 || day % 5 === 0)
    const days = page.days.slice(0, numbered.length)
    expect(page.days).toHaveLength(3 * numbered.length)
    expect(days.map((text) => text.text)).toEqual(numbered.map(String))
    for (const [i, text] of days.entries()) {
      expect(text.y).toBeCloseTo(plotBottom + 2.7)
      expect((text.x + text.end) / 2).toBeCloseTo(10 + (numbered[i] - 0.5) * step)
    }
  })

  it.each([
    ["a6", 10, [0, 2, 4, 6, 8, 10, 12, 14]],
    ["a7", 10, [0, 3, 6, 9, 12]],
    ["a7", 20, [0, 5, 10, 15, 20]],
    ["a7", 41, [0, 20, 40, 60, 80]],
    ["a7", 999, [0, 300, 600, 900, 1200]],
  ] as const)("on %s scales %i in even steps up from zero", (size, scale, values) => {
    const page = graph(size, { scale })
    const numbers = page.scale.slice(0, values.length)
    const rows = page.across.slice(0, values.length).reverse()

    expect(page.scale).toHaveLength(3 * values.length)
    expect(numbers.map((text) => text.text)).toEqual(values.map(String))
    for (const [i, text] of numbers.entries()) {
      expect(text.y).toBeCloseTo(rows[i].y1 + 0.8)
      expect(text.size).toBeLessThanOrEqual(2.2)
      expect(text.x).toBeGreaterThanOrEqual(5 - 0.001)
    }
  })

  it.each([
    ["a7", 60, 80, ["60", "65", "70", "75", "80"]],
    ["a7", 60, 61, ["60", "61", "62", "63", "64"]],
    ["a7", 0, 10, ["0", "3", "6", "9", "12"]],
    ["a7", 998, 999, ["998", "999", "1000", "1001", "1002"]],
    ["a6", 5, null, ["5"]],
    ["a6", 0, null, ["0"]],
    // Only tampered storage has such a pair: it still counts up.
    ["a7", 80, 60, ["80", "81", "82", "83", "84"]],
  ] as const)("on %s scales from %i to %s", (size, lowest, scale, values) => {
    const page = graph(size, { lowest, scale })
    const numbers = page.scale.slice(0, values.length)
    const bottom = page.across.find((line) => line.color === "#777")?.y1 as number

    expect(page.scale).toHaveLength(3 * values.length)
    expect(numbers.map((text) => text.text)).toEqual(values)
    expect(numbers[0].y).toBeCloseTo(bottom + 0.8)
    for (const text of numbers) expect(text.x).toBeGreaterThanOrEqual(5 - 0.001)
  })

  it.each(SIZE_NAMES)("on %s prints no scale numbers for an empty scale", (size) => {
    const page = graph(size, { lowest: null, scale: null })

    expect(page.across).not.toHaveLength(0)
    expect(page.scale).toEqual([])
  })

  it.each([
    ["a6", "", 69],
    ["a7", "", 38],
    ["field-notes", "   ", 53],
    ["passport", "", 38],
  ] as const)("on %s gives the name %j a line to write on", (size, name, length) => {
    const page = graph(size, { name })
    const written = page.lines.filter((line) => line.color === "#444")

    expect(page.names).toEqual([])
    expect(written).toHaveLength(3)
    expect(written[0]).toMatchObject({ x1: 5, y1: 8.6, x2: 5 + length, y2: 8.6, width: 0.2 })
  })

  it.each(["a7", "field-notes", "passport"] as const)(
    "on %s shrinks a long name clear of the month",
    (size) => {
      const page = graph(size, { name: "W".repeat(20), month: "2027-09" })

      expect(page.names).toHaveLength(3)
      expect(page.names[0].size).toBeLessThan(3.2)
      expect(page.names[0].end).toBeLessThan(page.months[0].x)
      expect(page.months[0].text).toBe("September 2027")
    },
  )

  it("on a6 has room for the longest name at full size", () => {
    const page = graph("a6", { name: "W".repeat(20), month: "2027-09" })

    expect(page.names).toHaveLength(3)
    expect(page.names[0].size).toBe(3.2)
    expect(page.names[0].end).toBeLessThan(page.months[0].x)
  })
})
