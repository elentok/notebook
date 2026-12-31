import { SIZES } from "./sizes"
import type { Notebook } from "./types"

export type Fields = Record<string, unknown>

export function isObject(value: unknown): value is Fields {
  return typeof value === "object" && value !== null
}

function hasStrings(value: Fields, ...keys: string[]) {
  return keys.every((key) => typeof value[key] === "string")
}

function isHabits(value: unknown, count: number, hasScale: boolean) {
  return (
    Array.isArray(value) &&
    value.length === count &&
    value.every(
      (habit) =>
        isObject(habit) &&
        hasStrings(habit, "name", "month") &&
        (!hasScale ||
          ((habit.scale === null || typeof habit.scale === "number") &&
            (habit.lowest == null || typeof habit.lowest === "number"))),
    )
  )
}

function isPage(page: unknown) {
  if (!isObject(page) || !hasStrings(page, "id")) return false
  if (page.kind === "week") return hasStrings(page, "start")
  if (page.kind === "graph") return isHabits(page.habits, 3, true)
  if (page.kind === "calendar") return isHabits(page.habits, 6, false)
  return page.kind === "lined"
}

/** Whether a record from storage or a file can be opened. */
export function isNotebook(record: unknown): record is Notebook {
  if (!isObject(record) || !isObject(record.cover)) return false
  const { cover, pages, size, firstDay } = record
  return (
    record.schemaVersion === 1 &&
    hasStrings(record, "id", "createdAt", "name") &&
    typeof record.revision === "number" &&
    typeof size === "string" &&
    Object.hasOwn(SIZES, size) &&
    (firstDay === "sunday" || firstDay === "monday") &&
    Array.isArray(pages) &&
    pages.every(isPage) &&
    hasStrings(cover, "name", "date") &&
    ["x", "y", "zoom"].every((key) => typeof cover[key] === "number") &&
    (cover.hideLabel === undefined || typeof cover.hideLabel === "boolean")
  )
}
