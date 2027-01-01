import type { FirstDay } from "./types"

// Not Intl: the text must be the same English on every machine.
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function shortMonth(name: string): string {
  return name.slice(0, 3)
}

/** `month` is YYYY-MM. */
export function readMonth(month: string) {
  const [year, number] = month.split("-").map(Number)
  return {
    year,
    name: MONTHS[number - 1],
    days: new Date(Date.UTC(year, number, 0)).getUTCDate(),
  }
}

/** The local date as YYYY-MM-DD. */
export function today() {
  const now = new Date()
  const two = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

/** Works in UTC, so the local time zone and daylight saving cannot move the date. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function weekStart(date: string, firstDay: FirstDay): string {
  const first = firstDay === "monday" ? 1 : 0
  return addDays(date, -((new Date(date).getUTCDay() - first + 7) % 7))
}

/** The date range of `weeks` weeks in a row; only the end year is written. */
export function weekName(start: string, weeks = 1): string {
  const end = addDays(start, weeks * 7 - 1)
  const from = new Date(start)
  const to = new Date(end)
  const day = (date: Date) => `${date.getUTCDate()} ${shortMonth(MONTHS[date.getUTCMonth()])}`
  // YYYY-MM, so the same month of another year is another month.
  const begin = start.slice(0, 7) === end.slice(0, 7) ? from.getUTCDate() : day(from)
  return `${begin} – ${day(to)} ${to.getUTCFullYear()}`
}
