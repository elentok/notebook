import "fake-indexeddb/auto"
import { IDBFactory } from "fake-indexeddb"
import { openDB } from "idb"
import { beforeEach, expect, test, vi } from "vitest"
import type { Notebook } from "../notebook/types"

let db: typeof import("./db")

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory()
  // The module keeps its connection, so each test loads a fresh one.
  vi.resetModules()
  db = await import("./db")
})

function notebook(name: string, createdAt = "2027-01-01T00:00:00.000Z"): Notebook {
  return { ...db.newNotebook({ name, size: "a6", firstDay: "sunday" }), createdAt }
}

test("a saved new notebook reads back with schema version 1 and its revision", async () => {
  const created = db.newNotebook({ name: "Trip", size: "a7", firstDay: "monday" })

  await db.saveNotebook(created)

  const { notebooks } = await db.listNotebooks()
  expect(notebooks).toStrictEqual([created])
  expect(created).toMatchObject({
    schemaVersion: 1,
    revision: 1,
    name: "Trip",
    size: "a7",
    firstDay: "monday",
    pages: [],
    cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
  })
})

test("the list is newest first whatever the insert order", async () => {
  for (const [name, year] of [
    ["middle", 2026],
    ["newest", 2027],
    ["oldest", 2025],
  ] as const) {
    await db.saveNotebook(notebook(name, `${year}-01-01T00:00:00.000Z`))
  }

  const { notebooks } = await db.listNotebooks()

  expect(notebooks.map((n) => n.name)).toEqual(["newest", "middle", "oldest"])
})

test("the database has the three stores at version 1", async () => {
  await db.listNotebooks()

  const raw = await openDB("printable-notebooks")

  expect(raw.version).toBe(1)
  expect([...raw.objectStoreNames]).toEqual(["deleted", "notebooks", "pictures"])
  raw.close()
})

test("two saves started without waiting end with the second value", async () => {
  const first = notebook("first")

  await Promise.all([db.saveNotebook(first), db.saveNotebook({ ...first, name: "second" })])

  const { notebooks } = await db.listNotebooks()
  expect(notebooks).toStrictEqual([{ ...first, name: "second", revision: 2 }])
})

test("delete removes the record and the picture and keeps the id as deleted", async () => {
  const gone = notebook("gone")
  const kept = notebook("kept")
  await db.saveNotebook(gone)
  await db.saveNotebook(kept)
  const raw = await openDB("printable-notebooks")
  await raw.put("pictures", "picture of gone", gone.id)
  await raw.put("pictures", "picture of kept", kept.id)

  await db.deleteNotebook(gone.id)

  expect(await raw.getAllKeys("notebooks")).toEqual([kept.id])
  expect(await raw.getAllKeys("pictures")).toEqual([kept.id])
  expect(await raw.getAllKeys("deleted")).toEqual([gone.id])
  raw.close()
})

test("a delete right after an unawaited save leaves no record", async () => {
  const created = notebook("gone")

  await Promise.all([db.saveNotebook(created), db.deleteNotebook(created.id)])

  expect((await db.listNotebooks()).notebooks).toEqual([])
})

test("unreadable records are listed apart and left unchanged", async () => {
  const good = notebook("good")
  await db.saveNotebook(good)
  const bad = [
    { ...good, id: "newer", schemaVersion: 2 },
    { ...good, id: "no-cover", cover: undefined },
    { ...good, id: "bad-size", size: "a0" },
    { ...good, id: "bad-page", pages: [{ id: "p", kind: "graph", habits: [] }] },
  ]
  const raw = await openDB("printable-notebooks")
  for (const record of bad) await raw.put("notebooks", record)

  const { notebooks, unreadable } = await db.listNotebooks()

  expect(notebooks).toStrictEqual([good])
  expect(unreadable).toHaveLength(bad.length)
  for (const record of bad) {
    expect(await raw.get("notebooks", record.id)).toStrictEqual(record)
  }
  raw.close()
})
