// Drawn for this project. Large enough that the build keeps it a file, outside the bundle.
import coverUrl from "./demo-cover.jpg"
import type { CalendarHabit, Notebook } from "./types"
import { addDays, readMonth, today, weekStart } from "./week"

/** The ready-made notebook of a first visit, dated for the month of `date`, YYYY-MM-DD. */
export function demoNotebook(date: string): Notebook {
  const month = date.slice(0, 7)
  const { name, year } = readMonth(month)
  // The first week that starts in the month.
  const start = weekStart(addDays(`${month}-01`, 6), "sunday")
  const habit = (name: string): CalendarHabit => ({ name, month })
  const graph = (name: string, scale: number) => ({ ...habit(name), scale })
  const lined = (number: number) => ({ id: `lined-${number}`, kind: "lined" as const })

  return {
    schemaVersion: 1,
    // Fixed, so that two tabs cannot make two.
    id: "demo",
    revision: 1,
    createdAt: new Date().toISOString(),
    name: "Demo notebook",
    size: "a6",
    firstDay: "sunday",
    // 16 pages with no filler page: the weeks start on a left page, and the habit pages face.
    pages: [
      lined(1),
      ...[0, 1, 2, 3].map((week) => ({
        id: `week-${week + 1}`,
        kind: "week" as const,
        start: addDays(start, week * 7),
      })),
      {
        id: "graph",
        kind: "graph",
        habits: [graph("Sleep (hours)", 10), graph("Water (glasses)", 8), graph("Mood", 5)],
      },
      {
        id: "calendar",
        kind: "calendar",
        habits: [
          habit("Read"),
          habit("Stretch"),
          habit("Walk"),
          habit("No sugar"),
          habit("Floss"),
          habit("Journal"),
        ],
      },
      ...[2, 3, 4, 5, 6].map(lined),
    ],
    cover: { name: "Demo notebook", date: `${name} ${year}`, x: 0, y: 0, zoom: 1 },
  }
}

/** The demo notebook and its cover picture; rejects when the picture cannot be loaded. */
export async function loadDemo() {
  // The start waits for this, so it does not wait for ever.
  const response = await fetch(coverUrl, { signal: AbortSignal.timeout(5000) })
  // A host may answer a missing file with its start page.
  if (!response.ok || response.headers.get("content-type") !== "image/jpeg") {
    throw new Error("The demo cover picture did not load.")
  }
  return { notebook: demoNotebook(today()), picture: await response.blob() }
}
