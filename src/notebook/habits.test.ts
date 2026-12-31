import { describe, expect, it } from "vitest"
import { monthList } from "./habits"
import { isAcceptedDate, isAcceptedMonth } from "./limits"

const habits = (...months: string[]) => months.map((month) => ({ name: "", month }))

describe("month list of a row title", () => {
  it("writes one month", () => {
    expect(monthList(habits("2027-01"))).toBe("Jan 2027")
  })

  it("names a repeated month once", () => {
    expect(monthList(habits("2027-01", "2027-01", "2027-01"))).toBe("Jan 2027")
  })

  it("keeps several months in habit order", () => {
    expect(monthList(habits("2027-02", "2026-12", "2027-02"))).toBe("Feb 2027, Dec 2026")
  })
})

describe("accepted years", () => {
  it.each([
    ["1899", false],
    ["1900", true],
    ["2999", true],
    ["3000", false],
  ])("year %s: %s", (year, accepted) => {
    expect(isAcceptedDate(`${year}-06-15`)).toBe(accepted)
    expect(isAcceptedMonth(`${year}-06`)).toBe(accepted)
  })

  it("refuses an empty or longer value", () => {
    expect(isAcceptedDate("")).toBe(false)
    expect(isAcceptedMonth("")).toBe(false)
    expect(isAcceptedDate("12027-06-15")).toBe(false)
    expect(isAcceptedMonth("12027-06")).toBe(false)
  })
})
