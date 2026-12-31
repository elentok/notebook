export type Size = "a6" | "a7" | "field-notes" | "passport"

export type FirstDay = "sunday" | "monday"

export type CalendarHabit = {
  name: string
  /** YYYY-MM */
  month: string
}

export type GraphHabit = CalendarHabit & {
  /** The highest value of the side scale. */
  scale: number | null
  /** The bottom value of the side scale. Older notebooks do not have it. */
  lowest?: number | null
}

export type PageEntry =
  | { id: string; kind: "lined" }
  /** `start` is YYYY-MM-DD */
  | { id: string; kind: "week"; start: string }
  | { id: string; kind: "graph"; habits: [GraphHabit, GraphHabit, GraphHabit] }
  | {
      id: string
      kind: "calendar"
      habits: [
        CalendarHabit,
        CalendarHabit,
        CalendarHabit,
        CalendarHabit,
        CalendarHabit,
        CalendarHabit,
      ]
    }

export type CoverSettings = {
  name: string
  date: string
  /** -1 to 1, 0 is centred */
  x: number
  /** -1 to 1, 0 is centred */
  y: number
  /** 1 to 2.5 */
  zoom: number
  /** Leaves the cover label off; absent means it is shown */
  hideLabel?: boolean
}

export type Notebook = {
  schemaVersion: 1
  id: string
  revision: number
  createdAt: string
  name: string
  size: Size
  firstDay: FirstDay
  pages: PageEntry[]
  cover: CoverSettings
}
