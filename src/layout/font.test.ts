import { describe, expect, it } from "vitest"
import { fitSize, measureText } from "./font"

// Expected widths are Arimo's (and Arial's) published advances, in thousandths of the size.
describe("measureText", () => {
  it("adds up the letters' own widths, with no kerning", () => {
    expect(measureText("A", 10, false)).toBeCloseTo(6.67, 2)
    // "AV" is a kerned pair.
    expect(measureText("AV", 10, false)).toBeCloseTo(13.34, 2)
  })

  it("measures bold with the bold widths", () => {
    expect(measureText("A", 10, true)).toBeCloseTo(7.22, 2)
  })

  it("measures a character Arimo lacks as the empty box", () => {
    // The box is glyph 0, 750 thousandths wide.
    expect(measureText("漢", 10, false)).toBeCloseTo(7.5, 2)
    expect(measureText("😀", 10, false)).toBeCloseTo(7.5, 2)
  })
})

describe("fitSize", () => {
  it("keeps the size of text that fits", () => {
    expect(fitSize("AAAA", 10, false, 30)).toBe(10)
  })

  it("shrinks longer text to exactly the width", () => {
    // Four "A" at size 10 are 26.68 wide.
    const size = fitSize("AAAA", 10, false, 13.34)

    expect(size).toBeCloseTo(5, 2)
    expect(measureText("AAAA", size, false)).toBeCloseTo(13.34, 6)
  })
})
