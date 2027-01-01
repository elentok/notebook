import { type IDBPDatabase, openDB } from "idb"
import { type Fields, isNotebook } from "../notebook/check"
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

/** A null `notebook` is a delete. */
type Change = { id: string; notebook: Notebook | null; newPicture?: boolean }

/** Not yet written, oldest first. */
let pending: Change[] = []
let failed = false

/**
 * Every picture as the tab has it, which after a failed save or a loss of the stored data is the
 * only copy. null is no picture.
 */
const pictures = new Map<string, Blob | null>()

/** What storage holds now for a notebook that this tab's copy of is behind. */
export type Update = {
  id: string
  /** null is deleted */
  entry: Entry | null
  /** A change made in this tab is not in it. */
  lost: boolean
}

/**
 * The revision of the stored record that this tab's copy comes from. The copy itself can lag: the
 * tab's own saves raise the stored revision without changing it.
 */
const revisions = new Map<string, number>()

let watcher: ((update: Update) => void) | undefined

let channel: BroadcastChannel | undefined

/** Carries the id of a notebook that some tab has written. A tab does not hear itself. */
function otherTabs() {
  channel ??= new BroadcastChannel("printable-notebooks")
  return channel
}

/** Reports what other tabs have done. There is one watcher. */
export function watch(listener: (update: Update) => void) {
  watcher = listener
  otherTabs().onmessage = ({ data }) => {
    queue = queue.then(() => reload(data, false).catch(disconnect))
  }
  return () => {
    watcher = undefined
    otherTabs().onmessage = null
  }
}

/** Reads again a notebook that another tab wrote; `refused` is after a save that it stopped. */
async function reload(id: string, refused: boolean) {
  // A delete that is still to be written wins.
  if (pending.some((change) => change.id === id && !change.notebook)) return
  const tx = (await open()).transaction(["notebooks", "pictures", "deleted"])
  const [record, picture, deleted] = await Promise.all([
    tx.objectStore("notebooks").get(id),
    tx.objectStore("pictures").get(id),
    tx.objectStore("deleted").get(id),
  ])
  // Missing is not deleted: the next save writes it back.
  if (!deleted && !record) return
  if (!deleted && !refused && revisions.has(id) && record.revision === revisions.get(id)) return

  const lost = refused || pending.some((change) => change.id === id)
  pending = pending.filter((change) => change.id !== id)
  if (pending.length === 0) failed = false
  let entry: Entry | null = null
  if (deleted) {
    pictures.delete(id)
    revisions.delete(id)
  } else {
    entry = isNotebook(record) ? record : unreadable(record)
    pictures.set(id, picture ?? null)
    revisions.set(id, record.revision)
  }
  notify()
  watcher?.({ id, entry, lost })
}

const listeners = new Set<() => void>()

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const hasUnsaved = () => pending.length > 0
/** True from a failed save until everything is written. */
export const saveFailed = () => failed

function notify() {
  for (const listener of listeners) listener()
}

/** "refused" writes nothing: the stored notebook is newer than this tab's copy, or deleted. */
async function write({ id, notebook, newPicture }: Change): Promise<"saved" | "refused"> {
  const tx = (await open()).transaction(["notebooks", "pictures", "deleted"], "readwrite")
  // Awaited last. A request that fails first must not leave this one unhandled.
  tx.done.catch(() => {})
  const notebooks = tx.objectStore("notebooks")
  const pictureStore = tx.objectStore("pictures")
  const deleted = tx.objectStore("deleted")

  if (!notebook) {
    await Promise.all([
      notebooks.delete(id),
      pictureStore.delete(id),
      deleted.put(true, id),
      tx.done,
    ])
    revisions.delete(id)
    return "saved"
  }
  const stored: Notebook | undefined = await notebooks.get(id)
  const base = revisions.get(id) ?? notebook.revision
  if (stored ? stored.revision !== base : await deleted.get(id)) return "refused"
  const revision = stored ? base + 1 : base
  await notebooks.put({ ...notebook, revision })
  // With no record, the browser has removed the data, so the picture is gone too.
  if (newPicture || !stored) {
    const picture = pictures.get(id)
    if (picture) await pictureStore.put(picture, id)
    else await pictureStore.delete(id)
  }
  await tx.done
  revisions.set(id, revision)
  return "saved"
}

/** A connection is not used again after an error: a write on it can hang. */
function disconnect() {
  connection?.then(
    (db) => db.close(),
    () => {},
  )
  connection = undefined
}

let queue = Promise.resolve()

async function flush() {
  while (pending.length > 0) {
    const change = pending[0]
    try {
      if ((await write(change)) === "refused") {
        // Drops this change and the later ones of the same old copy.
        await reload(change.id, true)
        continue
      }
    } catch {
      disconnect()
      failed = true
      notify()
      return
    }
    // A delete made meanwhile may have dropped it already.
    pending = pending.filter((other) => other !== change)
    otherTabs().postMessage(change.id)
  }
  failed = false
  notify()
}

/** Writes run one at a time, in call order. Resolves when the attempt is over, saved or not. */
function add(change: Change): Promise<void> {
  const older = pending.filter((other) => other.id === change.id)
  // While saves fail, each notebook keeps one change, so they do not pile up.
  if (failed || !change.notebook) {
    pending = pending.filter((other) => other.id !== change.id)
    change.newPicture ||= older.some((other) => other.newPicture)
  }
  pending.push(change)
  notify()
  queue = queue.then(flush)
  return queue
}

/**
 * The one path that writes a notebook.
 * A `picture` is written in the same transaction: null deletes it, and none leaves it as it is.
 */
export function saveNotebook(notebook: Notebook, picture?: Blob | null): Promise<void> {
  const newPicture = picture !== undefined
  if (newPicture) pictures.set(notebook.id, picture)
  return add({ id: notebook.id, notebook, newPicture })
}

/**
 * Stores a loaded record as a new notebook, record and picture together. It does not join the
 * pending changes: one that cannot be written is gone, and null says so.
 */
export function addNotebook(record: Notebook, picture: Blob | null): Promise<Notebook | null> {
  const notebook = {
    ...record,
    id: crypto.randomUUID(),
    revision: 1,
    createdAt: new Date().toISOString(),
  }
  const added = queue.then(async () => {
    pictures.set(notebook.id, picture)
    try {
      await write({ id: notebook.id, notebook, newPicture: true })
    } catch {
      disconnect()
      pictures.delete(notebook.id)
      return null
    }
    otherTabs().postMessage(notebook.id)
    return notebook
  })
  queue = added.then(() => {})
  return added
}

/** From memory: the stored picture is older than this one while it is unsaved. */
export function pictureOf(id: string): Blob | null {
  return pictures.get(id) ?? null
}

export function deleteNotebook(id: string): Promise<void> {
  pictures.delete(id)
  return add({ id, notebook: null })
}

/** A damaged or newer record. It is never written, only deleted. */
export type Unreadable = {
  unreadable: true
  /** The record's own key, so also a damaged one can be deleted. */
  id: string
  name: string
  /** "" when it cannot be read */
  createdAt: string
}

export type Entry = Notebook | Unreadable

export type Start = { entries: Entry[] } | { failure: "disk-full" | "blocked" }

type Demo = () => Promise<{ notebook: Notebook; picture: Blob }>

/**
 * Adds the demo notebook where none is stored and none was ever deleted. The check and the write are
 * one transaction, so two tabs add one. A failure adds nothing, and the next start tries again.
 */
async function addDemo(load: Demo) {
  try {
    const db = await open()
    // Asked first, so that the demo is not loaded for nothing.
    if (await db.count("deleted")) return
    const { notebook, picture } = await load()
    const tx = db.transaction(["notebooks", "pictures", "deleted"], "readwrite")
    tx.done.catch(() => {})
    const counts = await Promise.all([
      tx.objectStore("notebooks").count(),
      tx.objectStore("deleted").count(),
    ])
    if (counts.some((count) => count > 0)) return
    await tx.objectStore("notebooks").put(notebook)
    await tx.objectStore("pictures").put(picture, notebook.id)
    await tx.done
    otherTabs().postMessage(notebook.id)
  } catch (error) {
    console.error(error)
    disconnect()
  }
}

/** What the page shows first: the list, or why the storage cannot be opened. */
export async function openNotebooks(demo?: Demo): Promise<Start> {
  try {
    const entries = await listNotebooks()
    if (entries.length > 0 || !demo) return { entries }
    await addDemo(demo)
    return { entries: await listNotebooks() }
  } catch (error) {
    disconnect()
    const full = error instanceof DOMException && error.name === "QuotaExceededError"
    return { failure: full ? "disk-full" : "blocked" }
  }
}

/** Newest first. */
export async function listNotebooks(): Promise<Entry[]> {
  const tx = (await open()).transaction(["notebooks", "pictures"])
  const stored = tx.objectStore("pictures")
  const [records, ids, blobs] = await Promise.all([
    tx.objectStore("notebooks").getAll() as Promise<unknown[]>,
    stored.getAllKeys(),
    stored.getAll(),
  ])
  ids.forEach((id, i) => {
    if (!pictures.has(String(id))) pictures.set(String(id), blobs[i])
  })
  const entries = records.map((record) => (isNotebook(record) ? record : unreadable(record)))
  for (const entry of entries) {
    if (!("unreadable" in entry)) revisions.set(entry.id, entry.revision)
  }
  return entries.sort(newestFirst)
}

export const newestFirst = (a: Entry, b: Entry) => b.createdAt.localeCompare(a.createdAt)

/** What can still be shown of a record that is not a `Notebook`. */
function unreadable(record: unknown): Unreadable {
  const { id, name, createdAt } = record as Fields
  const time = typeof createdAt === "string" ? Date.parse(createdAt) : Number.NaN
  return {
    unreadable: true,
    id: id as string,
    name: typeof name === "string" && name.trim() ? name : "New notebook",
    createdAt: Number.isNaN(time) ? "" : new Date(time).toISOString(),
  }
}
