import { type IDBPDatabase, openDB } from "idb"
import { SIZES } from "../notebook/sizes"
import type { FirstDay, Notebook, Size } from "../notebook/types"

let connection: Promise<IDBPDatabase> | undefined

function open() {
  connection ??= openDB("printable-notebooks", 1, {
    upgrade(db) {
      db.createObjectStore("notebooks", { keyPath: "id" })
      // Both are keyed by notebook id.
      db.createObjectStore("pictures")
      db.createObjectStore("deleted")
    },
  })
  return connection
}

export function newNotebook(input: { name: string; size: Size; firstDay: FirstDay }): Notebook {
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    revision: 1,
    createdAt: new Date().toISOString(),
    ...input,
    pages: [],
    cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
  }
}

let queue: Promise<unknown> = Promise.resolve()

/** Every write goes through here, so writes run one at a time, in call order. */
function enqueue<T>(write: () => Promise<T>): Promise<T> {
  const result = queue.then(write)
  // A failed write must not stop the ones after it.
  queue = result.catch(() => {})
  return result
}

/**
 * The one path that writes a notebook.
 * Resolves with the stored record once its transaction is done.
 * A `picture` is written in that transaction too: null deletes it, and none leaves it as it is.
 */
export function saveNotebook(notebook: Notebook, picture?: Blob | null): Promise<Notebook> {
  return enqueue(async () => {
    const tx = (await open()).transaction(["notebooks", "pictures"], "readwrite")
    const notebooks = tx.objectStore("notebooks")
    const stored: Notebook | undefined = await notebooks.get(notebook.id)
    const saved = { ...notebook, revision: stored ? stored.revision + 1 : notebook.revision }
    await notebooks.put(saved)
    if (picture) await tx.objectStore("pictures").put(picture, notebook.id)
    if (picture === null) await tx.objectStore("pictures").delete(notebook.id)
    await tx.done
    return saved
  })
}

/** Queued behind the writes, so it sees the ones that are still waiting. */
export function readPicture(id: string): Promise<Blob | undefined> {
  return enqueue(async () => (await open()).get("pictures", id))
}

/** Queued behind the saves, so one that is still waiting cannot bring the notebook back. */
export function deleteNotebook(id: string): Promise<void> {
  return enqueue(async () => {
    const tx = (await open()).transaction(["notebooks", "pictures", "deleted"], "readwrite")
    await Promise.all([
      tx.objectStore("notebooks").delete(id),
      tx.objectStore("pictures").delete(id),
      tx.objectStore("deleted").put(true, id),
      tx.done,
    ])
  })
}

/** Newest first. `unreadable` holds damaged or newer records, which are never written. */
export async function listNotebooks(): Promise<{ notebooks: Notebook[]; unreadable: unknown[] }> {
  const records: unknown[] = await (await open()).getAll("notebooks")
  const notebooks = records.filter(isNotebook)
  notebooks.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return { notebooks, unreadable: records.filter((record) => !isNotebook(record)) }
}

type Fields = Record<string, unknown>

function isObject(value: unknown): value is Fields {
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
        (!hasScale || habit.scale === null || typeof habit.scale === "number"),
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

function isNotebook(record: unknown): record is Notebook {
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
    ["x", "y", "zoom"].every((key) => typeof cover[key] === "number")
  )
}
