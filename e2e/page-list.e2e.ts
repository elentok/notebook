import { expect, test } from "@playwright/test"
import { readStores, seed } from "./seed"

// The grip and the button glyphs are part of an added row's text.
const filler = (number: number) => `p. ${number}Filler pageadded by itself`
const added = (pages: string, title: string) =>
  `⠿p. ${pages}${title}${/^(Week|Habit)/.test(title) ? "Edit" : ""}↑↓✕`
const lined = (number: number) => added(`${number}`, "Lined page")

// Large: real drag, focus and a reload from the browser's database.
test("Page list", async ({ page }) => {
  // A Sunday, so the default week differs from the two week starts.
  await page.clock.setFixedTime(new Date(2027, 0, 17, 12))
  const addLined = page.getByRole("button", { name: "+ Lined pages" })
  const addWeeks = page.getByRole("button", { name: "+ Weeks" })
  const linedDialog = page.getByRole("dialog", { name: "Add lined pages" })
  const count = linedDialog.getByRole("textbox", { name: "How many" })
  const weeksDialog = page.getByRole("dialog", { name: "Add weeks" })
  const first = weeksDialog.getByLabel("First week: pick any day in it")
  const weeks = weeksDialog.getByRole("textbox", { name: "Number of weeks" })
  const rows = page.getByRole("list", { name: "Pages" }).getByRole("listitem")
  const add = page.getByRole("button", { name: "Add", exact: true })
  const counts = (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible()
  const storedPages = async () => (await readStores(page)).notebooks[0].pages.length

  await seed(page, "empty")
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(addLined).toBeVisible()
  await expect(page.getByText("Add:", { exact: true })).toBeVisible()
  await expect(rows).toHaveCount(0)

  // Escape and Cancel discard. Each open waits for the dialog's focus before it sends keys.
  await addLined.click()
  await expect(count).toBeFocused()
  await expect(count).toHaveValue("1")
  await count.fill("5")
  await page.keyboard.press("Escape")
  await expect(linedDialog).toBeHidden()
  await expect(addLined).toBeFocused()
  await addLined.click()
  await expect(count).toBeFocused()
  await expect(count).toHaveValue("1")
  await linedDialog.getByRole("button", { name: "Cancel" }).click()
  await expect(linedDialog).toBeHidden()
  await expect(addLined).toBeFocused()
  await expect(rows).toHaveCount(0)

  // Digits only, a length cap, and no add without a count.
  await addLined.click()
  await expect(count).toBeFocused()
  await count.fill("")
  await count.pressSequentially("-a.")
  await expect(count).toHaveValue("")
  await expect(add).toBeDisabled()
  await expect(count).toHaveAttribute("required", "")
  await expect(count).toHaveAttribute("maxlength", "3")
  await count.fill("0")
  await expect(add).toBeDisabled()
  await count.fill("1")
  await count.press("Enter")
  await expect(linedDialog).toBeHidden()
  await expect(addLined).toBeFocused()
  await expect(rows).toHaveText([lined(1), filler(2), filler(3), filler(4)])
  await counts("4 pages · 1 sheet + cover")

  // The default is 4 weeks from today.
  await addWeeks.click()
  await expect(first).toBeFocused()
  await expect(first).toHaveValue("2027-01-17")
  await expect(weeks).toHaveValue("4")
  await expect(weeksDialog.getByText("17 Jan – 13 Feb 2027", { exact: true })).toBeVisible()
  await first.fill("")
  await expect(add).toBeDisabled()
  await expect(first).toHaveAttribute("required", "")
  await first.fill("1899-12-31")
  await expect(add).toBeDisabled()
  // A Sunday in the last week of 2026.
  await first.fill("2026-12-27")
  await weeks.fill("2")
  await expect(weeksDialog.getByText("27 Dec – 9 Jan 2027", { exact: true })).toBeVisible()
  await add.click()
  await expect(weeksDialog).toBeHidden()
  await expect(addWeeks).toBeFocused()
  const sundayRows = [
    lined(1),
    added("2–3", "Week 27 Dec – 2 Jan 2027"),
    added("4–5", "Week 3 – 9 Jan 2027"),
    filler(6),
    filler(7),
    filler(8),
  ]
  await expect(rows).toHaveText(sundayRows)
  await counts("8 pages · 1 sheet + cover")

  const firstDays = page.getByRole("radiogroup", { name: "Week starts" })
  await firstDays.getByText("Monday").click()
  await expect(rows.nth(1)).toHaveText(added("2–3", "Week 28 Dec – 3 Jan 2027"))
  await expect(rows.nth(2)).toHaveText(added("4–5", "Week 4 – 10 Jan 2027"))

  // With a Monday start, a picked Sunday belongs to the week before it.
  await addWeeks.click()
  await expect(first).toBeFocused()
  await first.fill("2027-02-07")
  await weeks.fill("1")
  await expect(weeksDialog.getByText("1 – 7 Feb 2027", { exact: true })).toBeVisible()
  await add.click()
  await expect(rows.nth(3)).toHaveText(added("6–7", "Week 1 – 7 Feb 2027"))
  await expect(rows).toHaveCount(5)

  // 7 added pages so far: 70 weeks would make 147.
  await addWeeks.click()
  await expect(first).toBeFocused()
  await weeks.fill("70")
  await add.click()
  await expect(weeksDialog.getByRole("alert")).toHaveText(
    "Nothing was added. A notebook holds at most 128 pages, and this would make 147.",
  )
  await page.keyboard.press("Escape")
  await expect(weeksDialog).toBeHidden()
  await expect(rows).toHaveCount(5)

  // Exactly 128 added pages fit, filler pages not counted.
  await addLined.click()
  await expect(count).toBeFocused()
  await count.fill("122")
  await add.click()
  await expect(linedDialog.getByRole("alert")).toContainText("this would make 129.")
  await count.fill("121")
  await expect(linedDialog.getByRole("alert")).toBeHidden()
  await add.click()
  await expect(linedDialog).toBeHidden()
  await expect(rows.last()).toHaveText(lined(128))
  await counts("128 pages · 16 sheets + cover")

  // A habit page is refused over the limit like any other.
  const addGraphs = page.getByRole("button", { name: "+ Habit graphs" })
  const graphsDialog = page.getByRole("dialog", { name: "Add habit graphs" })
  await addGraphs.click()
  await expect(graphsDialog.getByLabel("Month")).toBeFocused()
  await add.click()
  await expect(graphsDialog.getByRole("alert")).toContainText("this would make 129.")
  await page.keyboard.press("Escape")
  await expect(graphsDialog).toBeHidden()

  // The screen changes before the write ends, so the reload waits for the database.
  await expect.poll(storedPages).toBe(125)
  const before = await rows.allTextContents()
  // The buttons stay in place while the list scrolls.
  await rows.last().scrollIntoViewIfNeeded()
  await expect(addLined).toBeInViewport()
  await expect(rows.first()).not.toBeInViewport()

  await page.reload()
  await expect(page.getByRole("listitem")).toContainText("A6 · 128 pages")
  await page.getByRole("button", { name: "Open" }).click()
  await expect(rows).toHaveText(before)
  await counts("128 pages · 16 sheets + cover")
  // Only the three week rows can be edited, not the lined or filler rows.
  await expect(rows.getByRole("button", { name: "Edit" })).toHaveCount(3)
  await expect(page.getByRole("button", { name: /Delete/ })).toHaveCount(0)

  // A second notebook, small enough to follow each move.
  const addAfter = page.getByText("Add after the selected page:", { exact: true })
  const addAtEnd = page.getByText("Add:", { exact: true })
  const addLinedPages = async (number: string) => {
    await addLined.click()
    await expect(count).toBeFocused()
    await count.fill(number)
    await add.click()
    await expect(linedDialog).toBeHidden()
  }
  const title = (row: number) => rows.nth(row).getByRole("button", { name: /^(Lined page|Week )/ })
  const up = (row: number) => rows.nth(row).getByRole("button", { name: "Move up" })
  const down = (row: number) => rows.nth(row).getByRole("button", { name: "Move down" })
  const remove = (row: number) => rows.nth(row).getByRole("button", { name: "Remove" })
  const selected = async (row: number) => {
    await expect(title(row)).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("button", { pressed: true })).toHaveCount(1)
  }
  const week1 = (pages: string) => added(pages, "Week 17 – 23 Jan 2027")
  const week2 = (pages: string) => added(pages, "Week 24 – 30 Jan 2027")

  await page.getByRole("button", { name: "← Notebooks" }).click()
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(addAtEnd).toBeVisible()
  await addLinedPages("2")
  await expect(addAfter).toBeVisible()
  await selected(1)

  // The new weeks go after the selected row, and the last of them is selected.
  await title(0).click()
  await selected(0)
  await addWeeks.click()
  await expect(first).toBeFocused()
  await weeks.fill("2")
  await add.click()
  await expect(rows).toHaveText([
    lined(1),
    week1("2–3"),
    week2("4–5"),
    lined(6),
    filler(7),
    filler(8),
  ])
  await selected(2)

  await expect(up(0)).toBeDisabled()
  await expect(down(0)).toBeEnabled()
  await expect(down(3)).toBeDisabled()
  await expect(up(3)).toBeEnabled()
  await expect(rows.nth(4).getByRole("button")).toHaveCount(0)
  await expect(rows.nth(4).getByText("⠿")).toHaveCount(0)

  // Down to the end: that arrow turns off, so focus goes to the other one.
  await down(2).click()
  await expect(rows).toHaveText([
    lined(1),
    week1("2–3"),
    lined(4),
    filler(5),
    week2("6–7"),
    filler(8),
  ])
  await expect(up(4)).toBeFocused()
  await selected(4)
  // A move skips the filler page.
  await up(4).press("Enter")
  await expect(rows.nth(2)).toHaveText(week2("4–5"))
  await expect(up(2)).toBeFocused()
  await up(2).press("Enter")
  await expect(rows.nth(1)).toHaveText(week2("2–3"))
  await expect(up(1)).toBeFocused()
  await up(1).press("Enter")
  await expect(rows).toHaveText([
    filler(1),
    week2("2–3"),
    lined(4),
    filler(5),
    week1("6–7"),
    lined(8),
  ])
  await expect(down(1)).toBeFocused()
  await selected(1)

  // Drag the last lined page to the top.
  await rows.nth(5).getByText("⠿").dragTo(rows.nth(1))
  await expect(rows).toHaveText([
    lined(1),
    week2("2–3"),
    lined(4),
    filler(5),
    week1("6–7"),
    filler(8),
  ])
  await selected(1)

  // Removing another row keeps the selection.
  await remove(2).click()
  const three = [lined(1), week2("2–3"), week1("4–5"), filler(6), filler(7), filler(8)]
  await expect(rows).toHaveText(three)
  await expect(remove(2)).toBeFocused()
  await selected(1)

  const storedCounts = async () =>
    (await readStores(page)).notebooks.map((notebook) => notebook.pages.length)
  await expect.poll(storedCounts).toContain(3)
  await page.reload()
  const card = page.getByRole("listitem").filter({ hasText: "A6 · 8 pages" })
  await card.getByRole("button", { name: "Open" }).click()
  await expect(rows).toHaveText(three)
  await expect(addAtEnd).toBeVisible()

  // The selection moves to the next added row, or to the previous one at the end.
  await title(1).click()
  await remove(1).click()
  await expect(rows).toHaveText([lined(1), week1("2–3"), filler(4)])
  await expect(remove(1)).toBeFocused()
  await selected(1)
  await remove(1).click()
  await expect(rows).toHaveText([lined(1), filler(2), filler(3), filler(4)])
  await expect(remove(0)).toBeFocused()
  await selected(0)
  await remove(0).click()
  await expect(rows).toHaveCount(0)
  await expect(addLined).toBeFocused()
  await expect(addAtEnd).toBeVisible()
})

// Large: native date and month fields, dialog focus and a reload from the browser's database.
test("Page list: habit pages and edits", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 17, 12))
  const addLined = page.getByRole("button", { name: "+ Lined pages" })
  const addWeeks = page.getByRole("button", { name: "+ Weeks" })
  const addGraphs = page.getByRole("button", { name: "+ Habit graphs" })
  const linedDialog = page.getByRole("dialog", { name: "Add lined pages" })
  const weeksDialog = page.getByRole("dialog", { name: "Add weeks" })
  const graphsDialog = page.getByRole("dialog", { name: "Add habit graphs" })
  const count = linedDialog.getByRole("textbox", { name: "How many" })
  const first = weeksDialog.getByLabel("First week: pick any day in it")
  const weeks = weeksDialog.getByRole("textbox", { name: "Number of weeks" })
  const rows = page.getByRole("list", { name: "Pages" }).getByRole("listitem")
  const add = page.getByRole("button", { name: "Add", exact: true })
  const addLinedPages = async (number: string) => {
    await addLined.click()
    await expect(count).toBeFocused()
    await count.fill(number)
    await add.click()
    await expect(linedDialog).toBeHidden()
  }

  // The seed that the mock checks read.
  await seed(page, "basic")
  await page.getByRole("button", { name: "Open" }).click()
  await expect(rows).toHaveText([
    filler(1),
    added("2–3", "Week 3 – 9 Jan 2027"),
    added("4–5", "Week 10 – 16 Jan 2027"),
    added("6", "Habit graphs · Jan 2027"),
    added("7", "Habit calendars · Jan 2027"),
    lined(8),
    lined(9),
    lined(10),
    filler(11),
    filler(12),
  ])
  await page.getByRole("button", { name: "← Notebooks" }).click()
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()

  // Habit pages go after the selected row, with the chosen month in every place.
  const addCalendars = page.getByRole("button", { name: "+ Habit calendars" })
  const calendarsDialog = page.getByRole("dialog", { name: "Add habit calendars" })
  const month = (dialog: typeof graphsDialog) => dialog.getByLabel("Month")
  await addLinedPages("1")
  await addGraphs.click()
  await expect(month(graphsDialog)).toBeFocused()
  await expect(month(graphsDialog)).toHaveValue("2027-01")
  await expect(graphsDialog.getByText("One page with 3 graphs.", { exact: true })).toBeVisible()
  for (const refused of ["", "1899-12", "3000-01"]) {
    await month(graphsDialog).fill(refused)
    await expect(add).toBeDisabled()
  }
  await month(graphsDialog).fill("2027-01")
  await add.click()
  await expect(graphsDialog).toBeHidden()
  await expect(addGraphs).toBeFocused()

  await rows.first().getByRole("button", { name: "Lined page" }).click()
  await addCalendars.click()
  await expect(month(calendarsDialog)).toBeFocused()
  await expect(calendarsDialog.getByText("One page with 6 calendars.")).toBeVisible()
  await month(calendarsDialog).fill("2027-03")
  await month(calendarsDialog).press("Enter")
  await expect(calendarsDialog).toBeHidden()
  await expect(addCalendars).toBeFocused()
  await expect(rows).toHaveText([
    lined(1),
    added("2", "Habit calendars · Mar 2027"),
    added("3", "Habit graphs · Jan 2027"),
    filler(4),
  ])
  await expect(page.getByRole("button", { pressed: true })).toHaveText("Habit calendars · Mar 2027")

  const edit = (row: number) => rows.nth(row).getByRole("button", { name: "Edit" })
  await expect(edit(0)).toHaveCount(0)
  await expect(edit(3)).toHaveCount(0)

  const graphs = page.getByRole("dialog", { name: "Habit graphs, page 3" })
  const name = (dialog: typeof graphs, number: number) => dialog.getByLabel(`Habit ${number}`)
  const scale = graphs.getByLabel("Highest")
  const lowest = graphs.getByLabel("Lowest")
  const done = page.getByRole("button", { name: "Done" })
  await edit(2).click()
  await expect(name(graphs, 1)).toBeFocused()
  await expect(
    graphs.getByText("Leave a name, or both Lowest and Highest, empty to write it by hand."),
  ).toBeVisible()
  await expect(scale).toHaveCount(3)
  await expect(name(graphs, 1)).toHaveValue("")
  await expect(scale.first()).toHaveValue("")
  await name(graphs, 1).fill("Sleep")
  await name(graphs, 2).pressSequentially("a".repeat(25))
  await expect(name(graphs, 2)).toHaveValue("a".repeat(20))
  await name(graphs, 3).fill("   ")
  await scale.first().pressSequentially("0-a.")
  await expect(scale.first()).toHaveValue("")
  await scale.first().pressSequentially("9999")
  await expect(scale.first()).toHaveValue("999")
  await lowest.first().fill("999")
  await expect(graphs.getByRole("alert")).toHaveText("Lowest must be lower than Highest")
  await expect(done).toBeDisabled()
  await lowest.first().fill("60")
  await expect(graphs.getByRole("alert")).toHaveCount(0)
  await month(graphs).nth(1).fill("")
  await expect(done).toBeDisabled()
  await month(graphs).nth(1).fill("2027-02")
  await done.click()
  await expect(graphs).toBeHidden()
  await expect(edit(2)).toBeFocused()
  await expect(rows.nth(2)).toHaveText(added("3", "Habit graphs · Jan 2027, Feb 2027"))

  // Cancel discards.
  await edit(2).click()
  await expect(name(graphs, 1)).toBeFocused()
  await name(graphs, 1).fill("Discarded")
  await graphs.getByRole("button", { name: "Cancel" }).click()
  await expect(graphs).toBeHidden()
  await expect(edit(2)).toBeFocused()

  const calendars = page.getByRole("dialog", { name: "Habit calendars, page 2" })
  await edit(1).click()
  await expect(name(calendars, 1)).toBeFocused()
  await expect(calendars.getByText("Leave a name empty to write it by hand.")).toBeVisible()
  await expect(month(calendars)).toHaveCount(6)
  await expect(calendars.getByLabel("Lowest")).toHaveCount(0)
  await expect(calendars.getByLabel("Highest")).toHaveCount(0)
  await name(calendars, 6).fill("Read")
  await name(calendars, 6).press("Enter")
  await expect(calendars).toBeHidden()
  await expect(edit(1)).toBeFocused()

  // Any day of a week picks that week.
  await addWeeks.click()
  await expect(first).toBeFocused()
  await weeks.fill("1")
  await add.click()
  await expect(weeksDialog).toBeHidden()
  const weekDialog = page.getByRole("dialog", { name: "Week, pages 4 and 5" })
  const day = weekDialog.getByLabel("Any day in the week")
  const weekRow = rows.filter({ hasText: "Week " })
  const editWeek = weekRow.getByRole("button", { name: "Edit" })
  await editWeek.click()
  await expect(day).toBeFocused()
  await expect(day).toHaveValue("2027-01-17")
  // Escape discards.
  await day.fill("2027-03-10")
  await page.keyboard.press("Escape")
  await expect(weekDialog).toBeHidden()
  await expect(editWeek).toBeFocused()
  await expect(weekRow).toHaveText(added("4–5", "Week 17 – 23 Jan 2027"))
  await editWeek.click()
  await expect(day).toBeFocused()
  await day.fill("")
  await expect(done).toBeDisabled()
  // A Wednesday.
  await day.fill("2027-02-10")
  await expect(weekDialog.getByText("7 – 13 Feb 2027", { exact: true })).toBeVisible()
  await done.click()
  await expect(weekDialog).toBeHidden()
  await expect(editWeek).toBeFocused()
  await expect(weekRow).toHaveText(added("4–5", "Week 7 – 13 Feb 2027"))

  const stored = async () =>
    (await readStores(page)).notebooks
      .flatMap((notebook) => notebook.pages)
      .find((entry) => entry.kind === "week" && entry.start === "2027-02-07")
  await expect.poll(stored).toBeTruthy()
  await page.reload()
  // Lined, calendars, graphs, a filler and the week make 6 pages, padded to 8.
  await page
    .getByRole("listitem")
    .filter({ hasText: "A6 · 8 pages" })
    .getByRole("button", { name: "Open" })
    .click()
  await expect(weekRow).toHaveText(added("4–5", "Week 7 – 13 Feb 2027"))
  // The added week moved the graphs down, and the title carries the new number.
  const moved = page.getByRole("dialog", { name: "Habit graphs, page 6" })
  await edit(4).click()
  await expect(name(moved, 1)).toHaveValue("Sleep")
  await expect(name(moved, 2)).toHaveValue("a".repeat(20))
  await expect(name(moved, 3)).toHaveValue("")
  await expect(moved.getByLabel("Lowest").first()).toHaveValue("60")
  await expect(moved.getByLabel("Highest").first()).toHaveValue("999")
  await expect(month(moved).nth(1)).toHaveValue("2027-02")
  await page.keyboard.press("Escape")
  await expect(moved).toBeHidden()
  await edit(1).click()
  await expect(name(calendars, 6)).toHaveValue("Read")
})

const DAY_NUMBERS = Array.from({ length: 31 }, (_, i) => `${i + 1}`)
const EVERY_FIFTH = ["1", "5", "10", "15", "20", "25", "30"]
const steps = (step: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => `${i * step}`)

const graphWords = (names: string[], days: string[], scales: string[][]) =>
  [0, 1, 2].flatMap((i) => [
    ...names.slice(i, i + 1),
    "January 2027",
    ...days,
    ...(scales[i] ?? []),
  ])
const calendarWords = (names: string[], months: string[], weekdays: string[]) =>
  [0, 1, 2, 3, 4, 5].flatMap((i) => [
    ...names.slice(i, i + 1),
    `${months[i % months.length]} 2027`,
    ...weekdays,
    ...DAY_NUMBERS,
  ])

const MONDAY_WEEK = [
  ...["28 Dec – 3 Jan 2027", "Mon 28", "Tue 29", "Wed 30", "Thu 31"],
  ...["Fri 1", "Sat 2", "Sun 3", "Notes"],
]
const SUNDAY_WEEK = [
  ...["27 Dec – 2 Jan 2027", "Sun 27", "Mon 28", "Tue 29", "Wed 30"],
  ...["Thu 31", "Fri 1", "Sat 2", "Notes"],
]
const GRAPH_NAMES = ["Sleep (hours)", "Water (glasses)", "Mood"]
const CALENDAR_NAMES = ["Read", "Stretch", "Walk", "No sugar", "Floss", "Journal"]
const PASSPORT_NAMES = ["Read", "Stretch", "Walk", "Water", "No phone", "Journal"]
const MIXED = ["Jan", "May", "Aug"]
const MONDAY_LONG = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
const SUNDAY_LONG = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

/** The words of each state in the page look mocks. */
const LOOKS = {
  "a7-typed-monday": {
    week: MONDAY_WEEK,
    graph: graphWords(GRAPH_NAMES, EVERY_FIFTH, Array(3).fill(steps(3, 4))),
    calendar: calendarWords(CALENDAR_NAMES, ["Jan"], ["M", "T", "W", "T", "F", "S", "S"]),
  },
  "field-notes-typed-monday": {
    week: MONDAY_WEEK,
    graph: graphWords(GRAPH_NAMES, EVERY_FIFTH, Array(3).fill(steps(2, 6))),
    calendar: calendarWords(CALENDAR_NAMES, ["Jan"], MONDAY_LONG),
  },
  "a6-typed-monday": {
    week: MONDAY_WEEK,
    graph: graphWords(GRAPH_NAMES, DAY_NUMBERS, Array(3).fill(steps(2, 7))),
    calendar: calendarWords(CALENDAR_NAMES, ["Jan"], MONDAY_LONG),
  },
  "passport-typed-monday": {
    week: MONDAY_WEEK,
    graph: graphWords(GRAPH_NAMES, EVERY_FIFTH, [steps(2, 5), steps(2, 5), steps(1, 5)]),
    calendar: calendarWords(PASSPORT_NAMES, MIXED, MONDAY_LONG),
  },
  "a7-empty-sunday": {
    week: SUNDAY_WEEK,
    graph: graphWords([], EVERY_FIFTH, []),
    calendar: calendarWords([], ["Jan"], ["S", "M", "T", "W", "T", "F", "S"]),
  },
  "field-notes-empty-sunday": {
    week: SUNDAY_WEEK,
    graph: graphWords([], EVERY_FIFTH, []),
    calendar: calendarWords([], ["Jan"], SUNDAY_LONG),
  },
  "a6-empty-sunday": {
    week: SUNDAY_WEEK,
    graph: graphWords([], DAY_NUMBERS, []),
    calendar: calendarWords([], ["Jan"], SUNDAY_LONG),
  },
  "passport-empty-sunday": {
    week: SUNDAY_WEEK,
    graph: graphWords([], EVERY_FIFTH, []),
    calendar: calendarWords([], MIXED, SUNDAY_LONG),
  },
}

// Large: the browser's fonts and the drawn pages of every size.
test("Page list: page looks", async ({ page }) => {
  const next = page.getByRole("button", { name: "Next" })
  const part = (name: string) => page.locator(`[data-mock-part="${name}"]`)
  /** `words` are those of all the pages with this part, in drawing order. */
  const draws = async (name: string, pages: number, words: string[]) => {
    const drawings = part(name).locator("svg")
    await expect(drawings).toHaveCount(pages)
    await expect(drawings.locator("text")).toHaveText(words)
    const fonts = await drawings
      .locator("xpath=descendant-or-self::*[local-name()='svg' or local-name()='text']")
      .evaluateAll((elements) =>
        elements.map((element) => {
          const style = getComputedStyle(element)
          return `${style.fontFamily} ${style.fontKerning}`
        }),
      )
    expect([...new Set(fonts)]).toStrictEqual(["Saira, Arimo none"])
  }

  await seed(page, "looks")
  for (const [state, words] of Object.entries(LOOKS)) {
    await page
      .getByRole("listitem")
      .filter({ hasText: state })
      .getByRole("button", { name: "Open" })
      .click()
    await draws("lined-page", 1, [])
    await next.click()
    await draws("weekly-spread", 2, words.week)
    // The week's name is 3.6 mm and bold, whatever the page's CSS says about fonts.
    const title = part("weekly-spread").locator("text").first()
    await expect(title).toHaveCSS("font-size", "3.6px")
    await expect(title).toHaveCSS("font-weight", "700")
    await next.click()
    await draws("habit-graph", 1, words.graph)
    await draws("habit-calendar", 1, words.calendar)
    await page.getByRole("button", { name: "← Notebooks" }).click()
  }
})

// Large: real layout, focus order and drawn output.
test("Page list: preview", async ({ page }) => {
  const rows = page.getByRole("list", { name: "Pages" }).getByRole("listitem")
  const spread = page.locator('[data-mock-part="spread"]')
  const sides = spread.locator("> *")
  const previous = page.getByRole("button", { name: "Previous" })
  const next = page.getByRole("button", { name: "Next" })
  const shows = (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible()
  /** How many drawn pages each side has; the dashed outline has none. */
  const drawn = async (left: number, right: number) => {
    await expect(sides.nth(0).locator("svg")).toHaveCount(left)
    await expect(sides.nth(1).locator("svg")).toHaveCount(right)
  }
  const title = (row: number, name: RegExp) => rows.nth(row).getByRole("button", { name })

  await seed(page, "basic")
  await page.getByRole("button", { name: "Open" }).click()

  await expect(page.getByRole("tab")).toHaveText(["Pages", "Cover", "A4 sheets"])
  await shows("Page 1 of 12")
  await drawn(0, 1)
  await expect(sides.nth(0)).toHaveCSS("border-top-style", "dashed")
  await expect(previous).toBeDisabled()

  // The page list, then the tabs and preview, then the pager.
  await rows.nth(7).getByRole("button", { name: "Remove" }).focus()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("tab", { name: "Pages" })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(next).toBeFocused()

  await next.click()
  await shows("Pages 2 – 3 of 12")
  await drawn(1, 1)
  await expect(spread).toContainText("3 – 9 Jan 2027")
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0)
  for (let turn = 0; turn < 5; turn++) await next.click()
  await shows("Page 12 of 12")
  await drawn(1, 0)
  await expect(sides.nth(1)).toHaveCSS("border-top-style", "dashed")
  await expect(next).toBeDisabled()

  // A removal leaves fewer spreads.
  await rows.nth(1).getByRole("button", { name: "Remove" }).click()
  await shows("Page 8 of 8")

  // A selected row shows its spread, and the pager leaves the selection alone.
  const graphs = title(2, /^Habit graphs/)
  await graphs.click()
  await shows("Pages 4 – 5 of 8")
  await expect(spread).toContainText("Sleep")
  await next.click()
  await shows("Pages 6 – 7 of 8")
  await expect(graphs).toHaveAttribute("aria-pressed", "true")
  await graphs.click()
  await shows("Pages 4 – 5 of 8")
  await previous.click()
  await shows("Pages 2 – 3 of 8")

  // Habits and weeks.
  await rows.nth(2).getByRole("button", { name: "Edit" }).click()
  const habit = page.getByRole("dialog").getByLabel("Habit 1")
  await expect(habit).toBeFocused()
  await habit.fill("Naps")
  await page.getByRole("button", { name: "Done" }).click()
  await next.click()
  await shows("Pages 4 – 5 of 8")
  await expect(spread).toContainText("Naps")
  await previous.click()
  await rows.nth(1).getByRole("button", { name: "Edit" }).click()
  const day = page.getByRole("dialog").getByLabel("Any day in the week")
  await expect(day).toBeFocused()
  await day.fill("2027-02-10")
  await page.getByRole("button", { name: "Done" }).click()
  await expect(spread).toContainText("7 – 13 Feb 2027")

  // A new add selects its row, which moves the preview.
  await title(5, /^Lined page/).click()
  await shows("Pages 6 – 7 of 8")
  await page.getByRole("button", { name: "+ Lined pages" }).click()
  const dialog = page.getByRole("dialog", { name: "Add lined pages" })
  await expect(dialog.getByRole("textbox", { name: "How many" })).toBeFocused()
  await page.getByRole("button", { name: "Add", exact: true }).click()
  // The ninth page pads the book to 12.
  await shows("Pages 8 – 9 of 12")

  // An A6 page is 330 px wide, and a small window shrinks it without changing its shape.
  const sheet = spread.locator("svg").first()
  const box = async () => {
    const bounds = await sheet.boundingBox()
    // Layout snaps to fractions of a pixel.
    return (
      bounds && {
        width: Math.round(bounds.width),
        shape: (bounds.width / bounds.height).toFixed(2),
      }
    )
  }
  const shape = (105 / 148).toFixed(2)
  await expect.poll(box).toStrictEqual({ width: 330, shape })
  // Too short for the page, then too narrow.
  for (const size of [
    { width: 1280, height: 500 },
    { width: 800, height: 720 },
  ]) {
    await page.setViewportSize(size)
    await expect.poll(async () => (await box())?.width).toBeLessThan(300)
    await expect.poll(async () => (await box())?.shape).toBe(shape)
    await expect(spread).toBeInViewport({ ratio: 1 })
    await expect(next).toBeInViewport({ ratio: 1 })
  }

  await page.getByRole("button", { name: "← Notebooks" }).click()
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(page.getByRole("heading", { name: "No pages yet" })).toBeVisible()
  await shows("Add lined pages, weeks or a habit page on the left.")
  await expect(spread).toHaveCount(0)
  await expect(next).toHaveCount(0)
})
