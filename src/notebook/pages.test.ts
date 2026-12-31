import { describe, expect, it } from "vitest"
import {
  isValidName,
  MAX_COVER_BOX_LENGTH,
  MAX_HABIT_NAME_LENGTH,
  MAX_NAME_LENGTH,
  readScale,
} from "./limits"
import {
  addedPageCount,
  bookPages,
  changeFirstDay,
  countsText,
  MAX_ADDED_PAGES,
  moveEntry,
  removeEntry,
  sheetCount,
} from "./pages"
import { SIZES } from "./sizes"
import type { Notebook, PageEntry } from "./types"

function notebook(pages: PageEntry[], changes: Partial<Notebook> = {}): Notebook {
  return {
    schemaVersion: 1,
    id: "n",
    revision: 1,
    createdAt: "2026-12-31T00:00:00Z",
    name: "Test",
    size: "a6",
    firstDay: "monday",
    pages,
    cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
    ...changes,
  }
}

const lined = (count: number): PageEntry[] =>
  Array.from({ length: count }, (_, i) => ({ id: `l${i}`, kind: "lined" }))

const week = (start: string): PageEntry => ({ id: start, kind: "week", start })

/** The entry id of each book page, "-" for a filler. */
const layout = (pages: PageEntry[]) => bookPages(notebook(pages)).map((p) => p.entry?.id ?? "-")

describe("bookPages", () => {
  it("has no pages for an empty list", () => {
    expect(bookPages(notebook([]))).toEqual([])
  })

  it("numbers the pages from 1 and pads them to a multiple of 4", () => {
    const [entry] = lined(1)

    expect(bookPages(notebook([entry]))).toEqual([
      { number: 1, entry },
      { number: 2, entry: null },
      { number: 3, entry: null },
      { number: 4, entry: null },
    ])
  })

  it("puts a filler before a week that would start on a right page", () => {
    const pages = [week("2027-01-04")]

    expect(layout(pages)).toEqual(["-", "2027-01-04", "2027-01-04", "-"])
    expect(pages).toHaveLength(1)
  })

  it("adds no filler before a week that starts on a left page", () => {
    expect(layout([...lined(1), week("2027-01-04")])).toEqual([
      "l0",
      "2027-01-04",
      "2027-01-04",
      "-",
    ])
  })
})

describe("moveEntry", () => {
  const pages = [...lined(1), week("2027-01-04")]

  it("moves a week past a lined page, so the filler pages change", () => {
    const moved = moveEntry(pages, "2027-01-04", 0)

    expect(layout(moved)).toEqual(["-", "2027-01-04", "2027-01-04", "l0"])
    expect(layout(pages)).toEqual(["l0", "2027-01-04", "2027-01-04", "-"])
  })

  it("moves an entry down", () => {
    expect(moveEntry(lined(3), "l0", 2).map((entry) => entry.id)).toEqual(["l1", "l2", "l0"])
  })
})

describe("removeEntry", () => {
  it.each([
    ["l0", ["l1", "l2"], "l1"],
    ["l1", ["l0", "l2"], "l2"],
    ["l2", ["l0", "l1"], "l1"],
  ])("removes %s and names its neighbour", (id, left, neighbour) => {
    const result = removeEntry(lined(3), id)

    expect(result.pages.map((entry) => entry.id)).toEqual(left)
    expect(result.neighbour).toBe(neighbour)
  })

  it("has no neighbour after the last entry", () => {
    expect(removeEntry(lined(1), "l0")).toEqual({ pages: [], neighbour: null })
  })
})

describe("the page limit", () => {
  it("is 128 added pages, a week counting as 2 and fillers not counting", () => {
    const full = notebook([week("2027-01-04"), ...lined(126)])

    expect(MAX_ADDED_PAGES).toBe(128)
    expect(addedPageCount(full)).toBe(128)
    expect(bookPages(full)).toHaveLength(132)
    expect(addedPageCount(notebook(lined(129)))).toBe(129)
  })
})

describe("sheetCount", () => {
  it.each([
    ["a6", 0, 0],
    ["a6", 8, 1],
    ["a6", 12, 2],
    ["a7", 16, 1],
    ["a7", 20, 2],
  ] as const)("on %s, prints %i pages on %i sheets", (size, pages, sheets) => {
    expect(sheetCount(notebook(lined(pages), { size }))).toBe(sheets)
  })

  it("changes with the size while the book pages stay", () => {
    const a6 = notebook([week("2027-01-04"), ...lined(12)])
    const a7: Notebook = { ...a6, size: "a7" }

    expect(bookPages(a7)).toEqual(bookPages(a6))
    expect([sheetCount(a6), sheetCount(a7)]).toEqual([2, 1])
  })
})

describe("countsText", () => {
  it.each([
    [12, "12 pages · 2 sheets + cover", "A6 · 12 pages"],
    [4, "4 pages · 1 sheet + cover", "A6 · 4 pages"],
    [0, "0 pages", "A6 · 0 pages"],
  ])("describes %i pages", (pages, header, card) => {
    expect(countsText(notebook(lined(pages)))).toEqual({ header, card })
  })

  it("takes the size name from SIZES", () => {
    expect(Object.values(SIZES).map((size) => size.label)).toEqual([
      "A6",
      "A7",
      "Field Notes",
      "Passport",
    ])
    expect(countsText(notebook([], { size: "field-notes" })).card).toBe("Field Notes · 0 pages")
  })
})

describe("changeFirstDay", () => {
  it.each([
    ["monday", "sunday", "2027-03-01", "2027-02-28"],
    ["monday", "sunday", "2029-01-01", "2028-12-31"],
    ["sunday", "monday", "2027-02-28", "2027-03-01"],
    ["sunday", "monday", "2028-12-31", "2029-01-01"],
  ] as const)("from %s to %s, moves the week of %s to %s", (from, to, start, moved) => {
    const input = notebook([...lined(1), week(start)], { firstDay: from })
    const before = structuredClone(input)

    expect(changeFirstDay(input, to)).toEqual({
      ...before,
      firstDay: to,
      pages: [before.pages[0], { id: start, kind: "week", start: moved }],
    })
    expect(input).toEqual(before)
  })

  it("changes nothing for the current first day", () => {
    const input = notebook([week("2027-03-01")])

    expect(changeFirstDay(input, "monday")).toEqual(input)
  })
})

describe("value limits", () => {
  it("caps names, habit names and cover boxes", () => {
    expect([MAX_NAME_LENGTH, MAX_HABIT_NAME_LENGTH, MAX_COVER_BOX_LENGTH]).toEqual([60, 20, 40])
  })

  it.each([
    ["", false],
    ["   ", false],
    ["a", true],
    ["a".repeat(60), true],
    ["a".repeat(61), false],
  ])("accepts the notebook name %j: %s", (name, valid) => {
    expect(isValidName(name)).toBe(valid)
  })

  it.each([
    ["", null],
    ["0", undefined],
    ["1", 1],
    ["999", 999],
    ["1000", undefined],
    ["1.5", undefined],
  ])("reads the scale %j as %s", (text, scale) => {
    expect(readScale(text)).toBe(scale)
  })

  it.each([
    ["", null],
    ["0", 0],
    ["999", 999],
    ["1000", undefined],
    ["-1", undefined],
  ])("reads the lowest value %j as %s", (text, lowest) => {
    expect(readScale(text, 0)).toBe(lowest)
  })
})
