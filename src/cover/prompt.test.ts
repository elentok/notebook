import { describe, expect, it } from "vitest"
import type { Notebook, Size } from "../notebook/types"
import { coverPrompt } from "./prompt"

function prompt(size: Size, hideLabel?: boolean) {
  return coverPrompt({ size, cover: { hideLabel } } as Notebook)
}

describe("coverPrompt", () => {
  it.each([
    ["a6", "2551 × 1819 pixel image (216 × 154 mm"],
    ["a7", "1819 × 1311 pixel image (154 × 111 mm"],
    ["field-notes", "2173 × 1724 pixel image (184 × 146 mm"],
    ["passport", "2173 × 1535 pixel image (184 × 130 mm"],
  ] as const)("asks for the trimmed cover plus the overrun on %s", (size, expected) => {
    expect(prompt(size)).toContain(expected)
  })

  it("keeps the label's area calm only when the label is shown", () => {
    expect(prompt("passport")).toContain("from x 1213 to 2012 px and from y 299 to 621 px")
    expect(prompt("passport", true)).not.toContain("name and date box")
  })

  it("ends where the theme is typed", () => {
    expect(prompt("passport").endsWith("Theme of the cover: ")).toBe(true)
  })
})
