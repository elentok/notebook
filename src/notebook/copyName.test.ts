import { describe, expect, it } from "vitest"
import { copyName } from "./copyName"

describe("copyName", () => {
  it("adds the first free counter", () => {
    expect(copyName("Trip", ["Trip"])).toBe("Trip (1)")
    expect(copyName("Trip", ["Trip", "Trip (1)", "Trip (3)"])).toBe("Trip (2)")
  })

  it("counts up from a name that has a counter", () => {
    expect(copyName("Trip (1)", ["Trip", "Trip (1)"])).toBe("Trip (2)")
  })

  it("keeps a year", () => {
    expect(copyName("Plans (2027)", ["Plans (2027)"])).toBe("Plans (2027) (1)")
  })

  it("cuts the base so that the counter fits in 60 characters", () => {
    const long = "a".repeat(60)
    const first = `${"a".repeat(56)} (1)`
    expect(copyName(long, [long])).toBe(first)
    expect(copyName(first, [long, first])).toBe(`${"a".repeat(56)} (2)`)
  })

  it("does not cut an emoji in half", () => {
    const name = `${"a".repeat(55)}😀aaa`
    expect(copyName(name, [name])).toBe(`${"a".repeat(55)} (1)`)
  })
})
