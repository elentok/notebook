import { describe, expect, it } from "vitest"
import type { CalendarHabit, FirstDay, Notebook, PageEntry, Size } from "../notebook/types"
import { measureText } from "./font"
import { layoutPage } from "./page"

function calendar(size: Size, habit: Partial<CalendarHabit> = {}, firstDay: FirstDay = "monday") {
  const one = { name: "Read", month: "2027-01", ...habit }
  const entry = { id: "c", kind: "calendar", habits: Array(6).fill(one) } as PageEntry
  const page = layoutPage({ size, firstDay } as Notebook, { number: 2, entry })
  const texts = page.shapes
    .filter((shape) => shape.type === "text")
    .map((text) => {
      const wide = measureText(text.text, text.size, text.bold)
      return { ...text, middle: text.x + wide / 2, end: text.x + wide }
    })
  return {
    ...page,
    lines: page.shapes.filter((shape) => shape.type === "line"),
    texts,
    names: texts.filter((text) => text.bold),
    months: texts.filter((text) => text.size === 2.3),
    weekdays: texts.filter((text) => text.size === 1.9),
    days: texts.filter((text) => text.size === 2.5),
  }
}

const upTo = (last: number) => Array.from({ length: last }, (_, i) => String(i + 1))

describe("habit calendar page", () => {
  it.each([
    // size, block width, row tops, row height, first week baseline, letters of a weekday
    ["a6", 45, [5, 56.5, 108], 5, 9.9, 2],
    ["a7", 29.5, [5, 37.5, 70], 4, 9.4, 1],
    ["field-notes", 37, [5, 52.5, 100], 5, 9.9, 2],
    ["passport", 37, [5, 44.5, 84], 5, 9.9, 2],
  ] as const)(
    "on %s places six blocks inside the margin",
    (size, width, tops, rowHeight, firstWeek, letters) => {
      const page = calendar(size)
      const blocks = tops.flatMap((top) => [5, 10 + width].map((x) => ({ x, top })))
      const column = width / 7

      expect(page.names).toMatchObject(
        blocks.map(({ x, top }) => ({ text: "Read", x, y: top + 3, size: 3, color: "#222" })),
      )
      expect(page.months).toMatchObject(
        blocks.map(({ top }) => ({ text: "Jan 2027", y: top + 3, bold: false })),
      )
      for (const [i, month] of page.months.entries()) {
        expect(month.end).toBeCloseTo(blocks[i].x + width)
      }

      const week = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => day.slice(0, letters))
      const weekdays = page.weekdays.slice(0, 7)
      expect(page.weekdays).toHaveLength(6 * 7)
      expect(weekdays.map((text) => text.text)).toEqual(week)
      for (const [i, text] of weekdays.entries()) {
        expect(text).toMatchObject({ y: 11, color: "#6f6f6f" })
        expect(text.middle).toBeCloseTo(5 + (i + 0.5) * column)
      }

      // January 2027 starts on a Friday, the fifth day of a Monday week.
      for (const [i, text] of page.days.slice(0, 31).entries()) {
        const place = i + 4
        expect(text.y).toBeCloseTo(5 + firstWeek + Math.floor(place / 7) * rowHeight)
        expect(text.middle).toBeCloseTo(5 + ((place % 7) + 0.5) * column)
      }

      expect(page.lines).toEqual([])
      expect(page.shapes.every((shape) => shape.type === "text")).toBe(true)
      for (const text of page.texts) {
        expect(text.x).toBeGreaterThanOrEqual(5)
        expect(text.y - text.size).toBeGreaterThanOrEqual(5 - 0.001)
        expect(text.end).toBeLessThanOrEqual(page.width - 5 + 0.001)
        expect(text.y).toBeLessThanOrEqual(page.height - 5)
      }
    },
  )

  it.each([
    ["monday", ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], 4],
    ["sunday", ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"], 5],
  ] as const)("starts the columns of a %s notebook with that day", (firstDay, week, column) => {
    const page = calendar("a6", {}, firstDay)

    expect(page.weekdays.slice(0, 7).map((text) => text.text)).toEqual(week)
    expect(page.days[0].middle).toBeCloseTo(5 + ((column + 0.5) * 45) / 7)
  })

  it.each([
    ["2027-02", 28],
    ["2028-02", 29],
    ["2027-04", 30],
    ["2027-01", 31],
  ])("shows the days of %s only", (month, last) => {
    const page = calendar("passport", { month })

    expect(page.days).toHaveLength(6 * last)
    expect(page.days.slice(0, last).map((text) => text.text)).toEqual(upTo(last))
  })

  // August 2027 starts on a Sunday, so a Monday week needs six rows for it.
  it.each([
    ["a7", 34.4],
    ["passport", 39.9],
  ] as const)("on %s fits a six-week month in a block", (size, lastBaseline) => {
    const page = calendar(size, { month: "2027-08" })
    const block = page.days.slice(0, 31)

    expect(new Set(block.map((text) => text.y)).size).toBe(6)
    expect(block[30].y).toBeCloseTo(lastBaseline)
    expect(block[30].y).toBeLessThan(page.names[2].y - page.names[2].size)
  })

  it.each([
    ["a6", "", 31],
    ["a7", "", 15.5],
    ["field-notes", "   ", 23],
    ["passport", "", 21],
  ] as const)("on %s gives the name %j a line to write on", (size, name, length) => {
    const page = calendar(size, { name })

    expect(page.names).toEqual([])
    expect(page.lines).toHaveLength(6)
    expect(page.lines[0]).toMatchObject({
      x1: 5,
      y1: 8.4,
      x2: 5 + length,
      y2: 8.4,
      width: 0.2,
      color: "#444",
    })
  })

  it.each(["a6", "a7", "field-notes", "passport"] as const)(
    "on %s shrinks a long name clear of the month",
    (size) => {
      const page = calendar(size, { name: "W".repeat(20) })

      expect(page.names).toHaveLength(6)
      expect(page.names[0].size).toBeLessThan(3)
      expect(page.names[0].end).toBeLessThan(page.months[0].x)
    },
  )
})
