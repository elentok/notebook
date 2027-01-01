import { expect, type Page } from "@playwright/test"

/** A picture of one colour, drawn in the page. */
type Drawn = { width: number; height: number; color: string }

type Seed = {
  notebooks: object[]
  /** JPEG bytes, or what to draw, by notebook id */
  pictures: Record<string, number[] | Drawn>
}

/** Dark and landscape, 4:3. */
const DARK: Drawn = { width: 400, height: 300, color: "#1d2a4a" }
/** Light and tall, 5:7. */
const LIGHT: Drawn = { width: 300, height: 420, color: "#f6efe2" }

const TYPED: [string, string] = ["Summer in Galilee", "2027"]
const LONG: [string, string] = ["Notes from the long road north", "January to March 2027"]
const EMPTY: [string, string] = ["", ""]

/** A notebook with no pages. Its id is its name. */
function coverNotebook(id: string, size: string, [name, date]: [string, string]) {
  return {
    schemaVersion: 1,
    id,
    revision: 1,
    createdAt: "2027-01-01T00:00:00.000Z",
    name: id,
    size,
    firstDay: "sunday",
    pages: [],
    cover: { name, date, x: 0, y: 0, zoom: 1 },
  }
}

const habit = (name: string, month = "2027-01") => ({ name, month })
const graph = (name: string, scale: number | null) => ({ ...habit(name), scale })

/** A notebook with one of each page, in an order that needs no filler page before the week. */
function looksNotebook(
  id: string,
  size: string,
  firstDay: "sunday" | "monday",
  graphs: object[],
  calendars: object[],
) {
  const start = firstDay === "monday" ? "2026-12-28" : "2026-12-27"
  return {
    schemaVersion: 1,
    id,
    revision: 1,
    createdAt: "2027-01-01T00:00:00.000Z",
    name: id,
    size,
    firstDay,
    pages: [
      { id: "lined", kind: "lined" },
      { id: "week", kind: "week", start },
      { id: "graph", kind: "graph", habits: graphs },
      { id: "calendar", kind: "calendar", habits: calendars },
    ],
    cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
  }
}

const typedGraphs = (sleep: number, water: number, mood: number) => [
  graph("Sleep (hours)", sleep),
  graph("Water (glasses)", water),
  graph("Mood", mood),
]
const emptyGraphs = Array.from({ length: 3 }, () => graph("", null))
const typedCalendars = ["Read", "Stretch", "Walk", "No sugar", "Floss", "Journal"].map((name) =>
  habit(name),
)
const emptyCalendars = Array.from({ length: 6 }, () => habit(""))
// The passport mock alone mixes months.
const MIXED = ["2027-01", "2027-05", "2027-08", "2027-01", "2027-05", "2027-08"]

function basicNotebook() {
  return {
    schemaVersion: 1,
    id: "summer",
    revision: 1,
    createdAt: "2027-01-01T00:00:00.000Z",
    name: "Summer 2027",
    size: "a6",
    firstDay: "sunday",
    pages: [
      { id: "week-1", kind: "week", start: "2027-01-03" },
      { id: "week-2", kind: "week", start: "2027-01-10" },
      {
        id: "graph",
        kind: "graph",
        habits: [graph("Sleep", 10), graph("Steps", 7), graph("", null)],
      },
      { id: "calendar", kind: "calendar", habits: Array.from({ length: 6 }, () => habit("")) },
      { id: "lined-1", kind: "lined" },
      { id: "lined-2", kind: "lined" },
      { id: "lined-3", kind: "lined" },
    ],
    cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
  }
}

/** Saved by a newer version, so this one cannot open it. */
const OLD_TRIP = {
  schemaVersion: 2,
  id: "old-trip",
  createdAt: "2026-06-01T00:00:00.000Z",
  name: "Old trip",
}

const SCENARIOS = {
  // One notebook for each state of the page look mocks, named after it.
  looks: {
    notebooks: [
      looksNotebook("a7-typed-monday", "a7", "monday", typedGraphs(12, 12, 12), typedCalendars),
      looksNotebook(
        "field-notes-typed-monday",
        "field-notes",
        "monday",
        typedGraphs(12, 12, 12),
        typedCalendars,
      ),
      looksNotebook("a6-typed-monday", "a6", "monday", typedGraphs(14, 14, 14), typedCalendars),
      looksNotebook(
        "passport-typed-monday",
        "passport",
        "monday",
        typedGraphs(10, 10, 5),
        ["Read", "Stretch", "Walk", "Water", "No phone", "Journal"].map((name, i) =>
          habit(name, MIXED[i]),
        ),
      ),
      looksNotebook("a7-empty-sunday", "a7", "sunday", emptyGraphs, emptyCalendars),
      looksNotebook(
        "field-notes-empty-sunday",
        "field-notes",
        "sunday",
        emptyGraphs,
        emptyCalendars,
      ),
      looksNotebook("a6-empty-sunday", "a6", "sunday", emptyGraphs, emptyCalendars),
      looksNotebook(
        "passport-empty-sunday",
        "passport",
        "sunday",
        emptyGraphs,
        MIXED.map((month) => habit("", month)),
      ),
    ],
    pictures: {},
  },
  empty: { notebooks: [], pictures: {} },
  // The graphs land on page 6 and the calendars on page 7, as in the mock.
  basic: { notebooks: [basicNotebook(), OLD_TRIP], pictures: {} },
  "basic-cover": { notebooks: [basicNotebook()], pictures: { summer: DARK } },
  "empty-cover": {
    notebooks: [
      { ...coverNotebook("summer", "a6", ["Summer 2027", "Jan – Mar"]), name: "Summer 2027" },
    ],
    pictures: { summer: DARK },
  },
  // One notebook for each state of the cover look mock; "adjust-picture" uses "a6-typed".
  covers: {
    notebooks: [
      coverNotebook("a6-typed", "a6", TYPED),
      coverNotebook("field-notes-typed", "field-notes", TYPED),
      coverNotebook("passport-typed", "passport", TYPED),
      coverNotebook("a7-typed", "a7", TYPED),
      coverNotebook("a6-light-picture", "a6", TYPED),
      coverNotebook("a6-long-words", "a6", LONG),
      coverNotebook("a6-empty-words", "a6", EMPTY),
      coverNotebook("a7-no-picture", "a7", TYPED),
      coverNotebook("a7-no-picture-empty", "a7", EMPTY),
    ],
    pictures: {
      "a6-typed": DARK,
      "field-notes-typed": DARK,
      "passport-typed": DARK,
      "a7-typed": DARK,
      "a6-light-picture": LIGHT,
      "a6-long-words": DARK,
      "a6-empty-words": DARK,
    },
  },
  // A Sunday notebook with one week page and a picture. The bytes are never decoded.
  week: {
    notebooks: [
      {
        schemaVersion: 1,
        id: "seeded",
        revision: 1,
        createdAt: "2027-01-01T00:00:00.000Z",
        name: "Seeded",
        size: "a6",
        firstDay: "sunday",
        pages: [{ id: "week-1", kind: "week", start: "2027-06-06" }],
        cover: { name: "", date: "", x: 0, y: 0, zoom: 1 },
      },
    ],
    pictures: { seeded: [255, 216, 255] },
  },
} satisfies Record<string, Seed>

/** The notebook records and the keys of the other two stores, as the page's database holds them. */
export function readStores(page: Page) {
  return page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const db = await done(indexedDB.open("printable-notebooks"))
    const tx = db.transaction(["notebooks", "pictures", "deleted"])
    const stores = await Promise.all([
      done(tx.objectStore("notebooks").getAll()),
      done(tx.objectStore("pictures").getAllKeys()),
      done(tx.objectStore("deleted").getAllKeys()),
    ])
    db.close()
    const [notebooks, pictures, deleted] = stores
    return { notebooks, pictures, deleted }
  })
}

/**
 * Opens the page with the scenario's data, as for someone who has deleted the demo notebook. The app
 * creates the database, so no schema is here.
 */
export async function seed(page: Page, scenario: keyof typeof SCENARIOS) {
  await page.goto("/")
  // One of them shows only after the app has read, and so created, the database.
  await expect(page.getByText(/^(No notebooks yet|Demo notebook)$/)).toBeVisible()

  await page.evaluate(async ({ notebooks, pictures }: Seed) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("printable-notebooks")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    // Drawn first: a transaction closes while it waits for anything else.
    const blobs: [string, Blob][] = []
    for (const [id, source] of Object.entries(pictures)) {
      if (Array.isArray(source)) {
        blobs.push([id, new Blob([new Uint8Array(source)], { type: "image/jpeg" })])
        continue
      }
      const canvas = new OffscreenCanvas(source.width, source.height)
      const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D
      context.fillStyle = source.color
      context.fillRect(0, 0, source.width, source.height)
      blobs.push([id, await canvas.convertToBlob({ type: "image/jpeg" })])
    }
    const tx = db.transaction(["notebooks", "pictures", "deleted"], "readwrite")
    tx.objectStore("notebooks").delete("demo")
    tx.objectStore("pictures").delete("demo")
    tx.objectStore("deleted").put(true, "demo")
    for (const record of notebooks) tx.objectStore("notebooks").put(record)
    for (const [id, blob] of blobs) tx.objectStore("pictures").put(blob, id)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    db.close()
  }, SCENARIOS[scenario])

  await page.reload()
}
