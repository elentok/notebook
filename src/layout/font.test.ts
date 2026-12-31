import { describe, expect, it } from "vitest"
import { fitSize, fontRuns, measureText } from "./font"

// Expected widths are the advances in the font files, in thousandths of the size.
describe("measureText", () => {
  it("adds up the letters' own widths, with no kerning", () => {
    expect(measureText("A", 10, false)).toBeCloseTo(6.84, 2)
    // "AV" is a kerned pair.
    expect(measureText("AV", 10, false)).toBeCloseTo(13.47, 2)
  })

  it("measures bold with the bold widths", () => {
    expect(measureText("A", 10, true)).toBeCloseTo(6.9, 2)
  })

  it("measures a letter Saira lacks with Arimo's width", () => {
    // Arimo's "Ж" is 1884 of 2048 units.
    expect(measureText("Ж", 10, false)).toBeCloseTo(9.2, 1)
    expect(measureText("AЖ", 10, false)).toBeCloseTo(6.84 + measureText("Ж", 10, false), 6)
  })

  it("measures a character no font has as the empty box", () => {
    // The box is Saira's glyph 0, 500 thousandths wide.
    expect(measureText("漢", 10, false)).toBeCloseTo(5, 2)
    expect(measureText("😀", 10, false)).toBeCloseTo(5, 2)
  })
})

describe("fontRuns", () => {
  const runs = (text: string) => fontRuns(text, false).map((run) => [run.text, run.font])

  it("takes Arimo only for the letters Saira lacks", () => {
    expect(runs("Trip Жду 2027")).toEqual([
      ["Trip ", 0],
      ["Жду", 1],
      [" 2027", 0],
    ])
  })

  it("keeps an accent with its letter", () => {
    expect(runs("Ж\u0301")).toEqual([["Ж\u0301", 1]])
  })

  it("keeps a Hebrew phrase whole", () => {
    expect(runs("Go: שלום, עולם!")).toEqual([
      ["Go: ", 0],
      ["שלום, עולם", 1],
      ["!", 0],
    ])
  })
})

describe("fitSize", () => {
  it("keeps the size of text that fits", () => {
    expect(fitSize("AAAA", 10, false, 30)).toBe(10)
  })

  it("shrinks longer text to exactly the width", () => {
    // Four "A" at size 10 are 27.36 wide.
    const size = fitSize("AAAA", 10, false, 13.68)

    expect(size).toBeCloseTo(5, 2)
    expect(measureText("AAAA", size, false)).toBeCloseTo(13.68, 6)
  })
})
