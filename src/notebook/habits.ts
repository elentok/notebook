import type { CalendarHabit, PageEntry } from "./types"
import { readMonth, shortMonth } from "./week"

/** A new habit page: every place has the month, and nothing else filled in. */
export function habitPage(kind: "graph" | "calendar", month: string): PageEntry {
  const id = crypto.randomUUID()
  const habit = () => ({ name: "", month })
  if (kind === "calendar") {
    return { id, kind, habits: [habit(), habit(), habit(), habit(), habit(), habit()] }
  }
  const graph = () => ({ ...habit(), scale: null })
  return { id, kind, habits: [graph(), graph(), graph()] }
}

/** The months of a habit page, each once, in habit order: "Jan 2027, Feb 2027". */
export function monthList(habits: CalendarHabit[]): string {
  return [...new Set(habits.map((habit) => habit.month))]
    .map((month) => {
      const { name, year } = readMonth(month)
      return `${shortMonth(name)} ${year}`
    })
    .join(", ")
}
