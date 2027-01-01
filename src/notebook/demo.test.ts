import { expect, test } from "vitest"
import { readBackup, writeBackup } from "../backup/backup"
import { demoNotebook } from "./demo"
import { bookPages } from "./pages"

test.each([
  ["2027-01-01", ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"], "January 2027"],
  // A month that starts on a Sunday.
  ["2026-02-28", ["2026-02-01", "2026-02-08", "2026-02-15", "2026-02-22"], "February 2026"],
])("the demo of %s is dated for its month", (date, starts, label) => {
  const { pages, cover } = demoNotebook(date)

  expect(pages.flatMap((page) => (page.kind === "week" ? [page.start] : []))).toEqual(starts)
  const habits = pages.flatMap((page) => ("habits" in page ? page.habits : []))
  expect(habits).toHaveLength(9)
  for (const habit of habits) expect(habit.month).toBe(date.slice(0, 7))
  expect(cover.date).toBe(label)
})

test("the demo has 16 pages with no filler page", () => {
  const book = bookPages(demoNotebook("2027-01-01"))

  expect(book).toHaveLength(16)
  expect(book.filter((page) => !page.entry)).toEqual([])
})

test("a backup of the demo loads back", async () => {
  const notebook = demoNotebook("2027-01-01")

  expect(await readBackup(await writeBackup(notebook, null))).toEqual({ notebook, picture: null })
})
