import { describe, expect, it } from "vitest"
import type { Notebook, PageEntry, Size } from "../notebook/types"
import { layoutPage } from "./page"

const layout = (size: Size, entry: PageEntry | null) =>
  layoutPage({ size } as Notebook, { number: 1, entry })

describe("lined page", () => {
  it.each([
    // size, width, height, line count, last line
    ["a6", 105, 148, 27, 140],
    ["a7", 74, 105, 19, 100],
    ["field-notes", 89, 140, 26, 135],
    ["passport", 89, 124, 22, 115],
  ] as const)("on %s has full-width lines 5 mm apart", (size, width, height, count, last) => {
    const page = layout(size, { id: "l", kind: "lined" })

    expect(page).toMatchObject({ width, height })
    expect(page.shapes).toHaveLength(count)
    expect(page.shapes).toEqual(
      Array.from({ length: count }, (_, i) => ({
        type: "line",
        x1: 5,
        y1: 10 + i * 5,
        x2: width - 5,
        y2: 10 + i * 5,
        width: 0.15,
        color: "#a3a3a3",
      })),
    )
    // The bottom 5 mm stay empty.
    expect(10 + (count - 1) * 5).toBe(last)
    expect(last).toBeLessThanOrEqual(height - 5)
  })

  it.each(["a6", "a7", "field-notes", "passport"] as const)(
    "is also what a filler page of %s gets",
    (size) => {
      const lined = layout(size, { id: "l", kind: "lined" })

      expect(lined.shapes.length).toBeGreaterThan(0)
      expect(layout(size, null)).toEqual(lined)
    },
  )
})
