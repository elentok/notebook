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
  vi.restoreAllMocks()
  db = await import("./db")
})

function notebook(name: string, createdAt = "2027-01-01T00:00:00.000Z"): Notebook {
  return { ...db.newNotebook({ name, size: "a6", firstDay: "sunday" }), createdAt }
}

test("a saved new notebook reads back with schema version 1 and its revision", async () => {
  const created = db.newNotebook({ name: "Trip", size: "a7", firstDay: "monday" })

  await db.saveNotebook(created)

  expect(await db.listNotebooks()).toStrictEqual([created])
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

  const notebooks = await db.listNotebooks()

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

  expect(await db.listNotebooks()).toStrictEqual([{ ...first, name: "second", revision: 2 }])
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

  expect(await db.listNotebooks()).toEqual([])
})

/** The next write gets as far as its commit and is then aborted, as with full storage. */
function failNextCommit() {
  const put = IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(function (
    this: IDBObjectStore,
    ...args
  ) {
    const request = put.apply(this, args)
    this.transaction.abort()
    return request
  })
}

async function stored() {
  const raw = await openDB("printable-notebooks")
  const records: Notebook[] = await raw.getAll("notebooks")
  const names = records.map((record) => record.name).sort()
  const ids = await raw.getAllKeys("pictures")
  const pictures = Object.fromEntries(
    await Promise.all(ids.map(async (id) => [id, await raw.get("pictures", id)])),
  )
  raw.close()
  return { names, pictures }
}

// The picture is a string: the fake database cannot clone a jsdom or Node Blob faithfully.
const picture = (text: string) => text as unknown as Blob

test("a failed save closes the connection, and the next change writes everything", async () => {
  const [first, second] = [notebook("first"), notebook("second")]
  await db.listNotebooks()
  const open = vi.spyOn(indexedDB, "open")
  const close = vi.spyOn(IDBDatabase.prototype, "close")

  failNextCommit()
  await expect(db.saveNotebook(first, picture("sea"))).resolves.toBeUndefined()

  expect([db.hasUnsaved(), db.saveFailed()]).toEqual([true, true])
  expect(close).toHaveBeenCalledTimes(1)
  expect(open).not.toHaveBeenCalled()

  await db.saveNotebook(second)

  expect(open).toHaveBeenCalledTimes(1)
  expect([db.hasUnsaved(), db.saveFailed()]).toEqual([false, false])
  expect(await stored()).toEqual({ names: ["first", "second"], pictures: { [first.id]: "sea" } })
})

test("a failed open is one more save error", async () => {
  vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
    throw new Error("no database")
  })

  await expect(db.saveNotebook(notebook("trip"))).resolves.toBeUndefined()
  expect(db.saveFailed()).toBe(true)

  await db.saveNotebook(notebook("next"))
  expect((await stored()).names).toEqual(["next", "trip"])
})

test("saves do not overlap, and are unsaved until done", async () => {
  await db.listNotebooks()
  const events: string[] = []
  const transaction = IDBDatabase.prototype.transaction
  vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
    this: IDBDatabase,
    ...args
  ) {
    const tx = transaction.apply(this, args)
    events.push("start")
    tx.addEventListener("complete", () => events.push("done"))
    return tx
  })

  const saves = [db.saveNotebook(notebook("a")), db.saveNotebook(notebook("b"))]
  expect(db.hasUnsaved()).toBe(true)
  await Promise.all(saves)

  expect(events).toEqual(["start", "done", "start", "done"])
  expect(db.hasUnsaved()).toBe(false)
})

test("a notebook whose record is gone is written back with its picture", async () => {
  const trip = notebook("trip")
  await db.saveNotebook(trip, picture("sea"))
  const raw = await openDB("printable-notebooks")
  await raw.delete("notebooks", trip.id)
  await raw.delete("pictures", trip.id)
  raw.close()

  await db.saveNotebook({ ...trip, name: "renamed" })

  expect(await stored()).toEqual({ names: ["renamed"], pictures: { [trip.id]: "sea" } })
})

test("a picture that was only listed is written back too", async () => {
  const trip = notebook("trip")
  const raw = await openDB("printable-notebooks", 1, {
    upgrade(created) {
      created.createObjectStore("notebooks", { keyPath: "id" })
      created.createObjectStore("pictures")
      created.createObjectStore("deleted")
    },
  })
  await raw.put("notebooks", trip)
  await raw.put("pictures", "sea", trip.id)
  await db.listNotebooks()
  await raw.clear("notebooks")
  await raw.clear("pictures")
  raw.close()

  await db.saveNotebook(trip)

  expect((await stored()).pictures).toEqual({ [trip.id]: "sea" })
})

test("a save for a deleted id writes nothing", async () => {
  const trip = notebook("trip")
  await db.saveNotebook(trip)
  await db.deleteNotebook(trip.id)

  await db.saveNotebook(trip, picture("sea"))

  expect(await stored()).toEqual({ names: [], pictures: {} })
})

test("deleting drops the pending changes of the notebook", async () => {
  const trip = notebook("trip")
  failNextCommit()
  await expect(db.saveNotebook(trip, picture("sea"))).resolves.toBeUndefined()

  await db.deleteNotebook(trip.id)

  expect(db.hasUnsaved()).toBe(false)
  expect(await stored()).toEqual({ names: [], pictures: {} })
})

/** A second tab: a module of its own on the same database, with what it was told. */
async function openTab() {
  vi.resetModules()
  const tab: typeof db = await import("./db")
  const updates: import("./db").Update[] = []
  const close = tab.watch((update) => updates.push(update))
  await tab.listNotebooks()
  return { tab, updates, close }
}

test("a save from an old revision changes nothing and reports the newer notebook", async () => {
  const trip = notebook("trip")
  await db.saveNotebook(trip, picture("sea"))
  const old = await openTab()
  const other = await openTab()
  old.close()

  await other.tab.saveNotebook({ ...trip, name: "newer" }, picture("hill"))
  await old.tab.saveNotebook({ ...trip, name: "older" }, picture("city"))

  expect(await stored()).toEqual({ names: ["newer"], pictures: { [trip.id]: "hill" } })
  expect(old.tab.pictureOf(trip.id)).toBe("hill")
  other.close()
})

test("a refused save reports changed or deleted", async () => {
  const trip = notebook("trip")
  const gone = notebook("gone")
  await db.saveNotebook(trip)
  await db.saveNotebook(gone)
  const old = await openTab()
  old.close()
  const other = await openTab()
  await other.tab.saveNotebook({ ...trip, name: "newer" })
  await other.tab.deleteNotebook(gone.id)
  other.close()
  const updates: unknown[] = []
  const close = old.tab.watch((update) => updates.push(update))

  await old.tab.saveNotebook({ ...trip, name: "older" })
  await old.tab.saveNotebook({ ...gone, name: "back" })

  expect(updates).toEqual([
    { id: trip.id, entry: { ...trip, name: "newer", revision: 2 }, lost: true },
    { id: gone.id, entry: null, lost: true },
  ])
  expect((await stored()).names).toEqual(["newer"])
  close()
})

test("a notice of a newer revision drops the unsaved changes and their warning", async () => {
  const trip = notebook("trip")
  await db.saveNotebook(trip)
  const behind = await openTab()
  failNextCommit()
  await behind.tab.saveNotebook({ ...trip, name: "unsaved" })
  expect(behind.tab.saveFailed()).toBe(true)

  const other = await openTab()
  await other.tab.saveNotebook({ ...trip, name: "newer" })

  await vi.waitFor(() =>
    expect(behind.updates).toMatchObject([{ entry: { name: "newer" }, lost: true }]),
  )
  expect([behind.tab.hasUnsaved(), behind.tab.saveFailed()]).toEqual([false, false])
  expect((await stored()).names).toEqual(["newer"])
  behind.close()
  other.close()
})

test("newer and damaged records are listed as unreadable, in order, and none is written", async () => {
  const good = notebook("good")
  await db.saveNotebook(good)
  const year = (n: number) => `${n}-01-01T00:00:00.000Z`
  const bad = [
    { ...good, id: "newer", name: "Newer", createdAt: year(2028), schemaVersion: 2 },
    { ...good, id: "no-cover", name: "No cover", createdAt: year(2026), cover: undefined },
    { ...good, id: "bad-size", name: "Bad size", createdAt: year(2025), size: "a0" },
    {
      ...good,
      id: "bad-page",
      name: "Bad page",
      createdAt: year(2024),
      pages: [{ id: "p", kind: "graph", habits: [] }],
    },
    { id: "nameless", createdAt: year(2023) },
    { id: "dateless", name: "Dateless", createdAt: "soon" },
  ]
  const raw = await openDB("printable-notebooks")
  for (const record of bad) await raw.put("notebooks", record)
  const put = vi.spyOn(IDBObjectStore.prototype, "put")

  const listed = await db.listNotebooks()

  const unreadable = (id: string, name: string, createdAt: string) => ({
    unreadable: true,
    id,
    name,
    createdAt,
  })
  expect(listed).toStrictEqual([
    unreadable("newer", "Newer", year(2028)),
    good,
    unreadable("no-cover", "No cover", year(2026)),
    unreadable("bad-size", "Bad size", year(2025)),
    unreadable("bad-page", "Bad page", year(2024)),
    unreadable("nameless", "New notebook", year(2023)),
    unreadable("dateless", "Dateless", ""),
  ])
  expect(put).not.toHaveBeenCalled()
  for (const record of bad) {
    expect(await raw.get("notebooks", record.id)).toStrictEqual(record)
  }
  raw.close()
})

const demo = () => {
  const record = { ...notebook("Demo notebook"), id: "demo" }
  return vi.fn(async () => ({ notebook: record, picture: picture("art") }))
}

test("a first start adds one demo with its picture, also when started twice", async () => {
  const load = demo()

  const starts = await Promise.all([db.openNotebooks(load), db.openNotebooks(load)])

  const one = { entries: [expect.objectContaining({ id: "demo", revision: 1 })] }
  expect(starts).toEqual([one, one])
  expect(await stored()).toEqual({ names: ["Demo notebook"], pictures: { demo: "art" } })
})

test("no demo is added or loaded when a notebook is stored", async () => {
  await db.saveNotebook(notebook("mine"))
  const load = demo()

  await db.openNotebooks(load)

  expect(load).not.toHaveBeenCalled()
  expect((await stored()).names).toEqual(["mine"])
})

test("a deleted demo does not come back", async () => {
  await db.openNotebooks(demo())
  await db.deleteNotebook("demo")
  const load = demo()

  expect(await db.openNotebooks(load)).toEqual({ entries: [] })
  expect(load).not.toHaveBeenCalled()
})

test("a demo that cannot be loaded or written leaves a normal empty start", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const gone = async () => {
    throw new TypeError("offline")
  }
  expect(await db.openNotebooks(gone)).toEqual({ entries: [] })

  failNextCommit()
  expect(await db.openNotebooks(demo())).toEqual({ entries: [] })
  expect(await stored()).toEqual({ names: [], pictures: {} })

  // The next start tries again.
  await db.openNotebooks(demo())
  expect((await stored()).names).toEqual(["Demo notebook"])
})
