import { describe, expect, it } from "vitest"
import { weekName, weekStart } from "./week"

describe("weekStart", () => {
  it.each([
    // first day, date, start of its week
    ["monday", "2026-12-28", "2026-12-28"],
    ["monday", "2027-01-03", "2026-12-28"],
    ["monday", "2026-12-31", "2026-12-28"],
    ["monday", "2027-02-01", "2027-02-01"],
    ["monday", "2027-01-31", "2027-01-25"],
    ["monday", "2027-01-28", "2027-01-25"],
    ["sunday", "2026-12-27", "2026-12-27"],
    ["sunday", "2027-01-02", "2026-12-27"],
    ["sunday", "2026-12-30", "2026-12-27"],
    ["sunday", "2027-01-31", "2027-01-31"],
    ["sunday", "2027-02-06", "2027-01-31"],
    ["sunday", "2027-02-03", "2027-01-31"],
  ] as const)("with %s first, puts %s in the week of %s", (firstDay, date, start) => {
    expect(weekStart(date, firstDay)).toBe(start)
  })
})

describe("weekName", () => {
  it.each([
    ["2027-01-04", "4 – 10 Jan 2027"],
    ["2027-01-26", "26 Jan – 1 Feb 2027"],
    ["2026-12-28", "28 Dec – 3 Jan 2027"],
  ])("names the week of %s", (start, name) => {
    expect(weekName(start)).toBe(name)
  })

  it("names a run of weeks from its first day to its last", () => {
    expect(weekName("2027-01-17", 4)).toBe("17 Jan – 13 Feb 2027")
  })

  it.each([
    ["2027-01-04", "4 Jan – 2 Jan 2028"],
    ["2026-12-28", "28 Dec – 26 Dec 2027"],
  ])("names both months when 52 weeks from %s end in the same month", (start, name) => {
    expect(weekName(start, 52)).toBe(name)
  })
})
