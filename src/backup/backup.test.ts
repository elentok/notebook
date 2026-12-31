import { beforeEach, expect, test, vi } from "vitest"
import type { Notebook, PageEntry } from "../notebook/types"
import { backupFileName, readBackup, writeBackup } from "./backup"

const NOTEBOOK: Notebook = {
  schemaVersion: 1,
  id: "summer",
  revision: 4,
  createdAt: "2027-01-01T00:00:00.000Z",
  name: "Summer 2027",
  size: "passport",
  firstDay: "monday",
  pages: [
    { id: "week", kind: "week", start: "2027-01-04" },
    { id: "lined", kind: "lined" },
  ],
  cover: { name: "Galilee", date: "2027", x: -0.5, y: 0.25, zoom: 1.5 },
}

/** Every byte value, over more than one piece of the encoder. */
const PICTURE = new Uint8Array(100_000).map((_, i) => i)
const picture = () => new Blob([PICTURE], { type: "image/jpeg" })

// Node decodes no images, so here a picture is one that starts with the bytes 0 1.
// The next two pairs of bytes are its width and height.
beforeEach(() => {
  vi.stubGlobal("createImageBitmap", async (blob: Blob) => {
    const bytes = new DataView(await blob.arrayBuffer())
    if (bytes.getUint16(0) !== 1) throw new Error("not an image")
    return { width: bytes.getUint16(2), height: bytes.getUint16(4), close() {} }
  })
})

test("a written backup reads back the same notebook and picture bytes", async () => {
  const read = await readBackup(await writeBackup(NOTEBOOK, picture()))

  if ("refused" in read) throw new Error(read.refused)
  expect(read.notebook).toStrictEqual(NOTEBOOK)
  expect(read.picture?.type).toBe("image/jpeg")
  const bytes = new Uint8Array((await read.picture?.arrayBuffer()) as ArrayBuffer)
  expect(bytes).toEqual(PICTURE)
})

test("a hidden cover label is kept", async () => {
  const notebook = { ...NOTEBOOK, cover: { ...NOTEBOOK.cover, hideLabel: true } }

  const read = await readBackup(await writeBackup(notebook, null))

  expect(read).toStrictEqual({ notebook, picture: null })
})

test("a backup with no picture reads back with none", async () => {
  const read = await readBackup(await writeBackup(NOTEBOOK, null))

  expect(read).toStrictEqual({ notebook: NOTEBOOK, picture: null })
})

test("what is not a whole notebook file of this format is refused", async () => {
  const good = await (await writeBackup(NOTEBOOK, picture())).text()
  const file = JSON.parse(good)
  const changed = (change: object) => JSON.stringify({ ...file, ...change })
  const bad = {
    text: "Buy milk",
    "truncated file": good.slice(0, good.length / 2),
    "another format version": changed({ formatVersion: 0 }),
    "record of a wrong shape": changed({ notebook: { ...NOTEBOOK, pages: "none" } }),
    "hidden label that is no boolean": changed({
      notebook: { ...NOTEBOOK, cover: { ...NOTEBOOK.cover, hideLabel: "yes" } },
    }),
    "no record": changed({ notebook: undefined }),
    "no picture field": changed({ picture: undefined }),
    "picture that is no base64": changed({ picture: "%%%" }),
    "picture that does not decode": changed({ picture: btoa("nonsense") }),
    "no object": "null",
  }

  for (const [what, text] of Object.entries(bad)) {
    expect(await readBackup(new Blob([text])), what).toStrictEqual({ refused: "not-a-notebook" })
  }
})

/** What the reader makes of a backup of the record, "loads" for one it takes. */
async function outcome(notebook: object, image: Blob | null = null) {
  const read = await readBackup(await writeBackup(notebook as Notebook, image))
  return "refused" in read ? read.refused : "loads"
}

const lined = (count: number): PageEntry[] =>
  Array.from({ length: count }, (_, i) => ({ id: `lined-${i}`, kind: "lined" }))
const weeks = (count: number, start = "2027-01-04"): PageEntry[] =>
  Array.from({ length: count }, (_, i) => ({ id: `week-${i}`, kind: "week", start }))
const habits = (kind: "graph" | "calendar", habit: object) => ({
  pages: [
    {
      id: "habits",
      kind,
      habits: Array.from({ length: kind === "graph" ? 3 : 6 }, () => ({
        name: "",
        month: "2027-01",
        scale: null,
        ...habit,
      })),
    },
  ],
})
const cover = (change: object) => ({ cover: { ...NOTEBOOK.cover, ...change } })
const long = (length: number) => "x".repeat(length)

test.each<[string, object[], object[]]>([
  [
    "added pages",
    [{ pages: lined(128) }, { pages: weeks(64) }],
    [{ pages: lined(129) }, { pages: [...lined(127), ...weeks(1)] }],
  ],
  ["notebook name", [{ name: "x" }, { name: long(60) }], [{ name: " " }, { name: long(61) }]],
  [
    "habit name",
    [habits("graph", { name: long(20) }), habits("calendar", { name: "" })],
    [habits("graph", { name: long(21) }), habits("calendar", { name: long(21) })],
  ],
  ["name on the cover", [cover({ name: long(40) })], [cover({ name: long(41) })]],
  ["date on the cover", [cover({ date: long(40) })], [cover({ date: long(41) })]],
  [
    "scale",
    [habits("graph", { scale: 1 }), habits("graph", { scale: 999 })],
    [0, 1000, 1.5].map((scale) => habits("graph", { scale })),
  ],
  [
    "lowest value",
    [{ lowest: null }, { lowest: 0 }, { lowest: 999 }, { lowest: 60, scale: 61 }].map((values) =>
      habits("graph", values),
    ),
    [
      { lowest: -1 },
      { lowest: 1000 },
      { lowest: 1.5 },
      { lowest: 60, scale: 60 },
      { lowest: 61, scale: 60 },
    ].map((values) => habits("graph", values)),
  ],
  [
    "week date",
    [{ pages: weeks(1, "1900-01-01") }, { pages: weeks(1, "2999-12-31") }],
    [{ pages: weeks(1, "1899-12-31") }, { pages: weeks(1, "3000-01-01") }],
  ],
  [
    "habit month",
    [habits("graph", { month: "1900-01" }), habits("calendar", { month: "2999-12" })],
    [habits("graph", { month: "1899-12" }), habits("calendar", { month: "3000-01" })],
  ],
  [
    "month and day of a date",
    [{ pages: weeks(1, "2027-12-31") }, habits("graph", { month: "2027-12" })],
    [
      { pages: weeks(1, "2027-13-01") },
      { pages: weeks(1, "2027-01-32") },
      habits("graph", { month: "2027-13" }),
      habits("calendar", { month: "2027-00" }),
    ],
  ],
  ["cover x", [cover({ x: -1 }), cover({ x: 1 })], [cover({ x: -1.01 }), cover({ x: 1.01 })]],
  ["cover y", [cover({ y: -1 }), cover({ y: 1 })], [cover({ y: -1.01 }), cover({ y: 1.01 })]],
  [
    "cover zoom",
    [cover({ zoom: 1 }), cover({ zoom: 2.5 })],
    [cover({ zoom: 0.99 }), cover({ zoom: 2.51 })],
  ],
])("the limit of the %s", async (_, inside, outside) => {
  for (const change of inside) {
    expect(await outcome({ ...NOTEBOOK, ...change }), JSON.stringify(change)).toBe("loads")
  }
  for (const change of outside) {
    expect(await outcome({ ...NOTEBOOK, ...change }), JSON.stringify(change)).toBe("over-limit")
  }
})

test("the limit of the picture's long side", async () => {
  const sized = (width: number, height: number) =>
    new Blob([new Uint8Array([0, 1, width >> 8, width & 255, height >> 8, height & 255])])

  expect(await outcome(NOTEBOOK, sized(3000, 3000))).toBe("loads")
  expect(await outcome(NOTEBOOK, sized(3001, 1))).toBe("over-limit")
  expect(await outcome(NOTEBOOK, sized(1, 3001))).toBe("over-limit")
})

test("a higher format version or schemaVersion is newer, whatever else it holds", async () => {
  const newer = {
    "format version": { formatVersion: 2, pages: [] },
    schemaVersion: { formatVersion: 1, notebook: { schemaVersion: 2, leaves: 3 } },
  }

  for (const [what, file] of Object.entries(newer)) {
    const read = await readBackup(new Blob([JSON.stringify(file)]))
    expect(read, what).toStrictEqual({ refused: "newer" })
  }
})

test("a file over 30 MB is refused by its size", async () => {
  const good = await (await writeBackup(NOTEBOOK, null)).text()
  // JSON takes spaces at the end, so only the size differs.
  const sized = (size: number) => new Blob([good.padEnd(size)])

  expect(await readBackup(sized(30_000_000))).not.toHaveProperty("refused")
  expect(await readBackup(sized(30_000_001))).toStrictEqual({ refused: "too-big" })
})

test("the file name replaces each character a file cannot have", () => {
  expect(backupFileName('a/b\\c:d*e?f"g<h>i|j / Trip')).toBe("a-b-c-d-e-f-g-h-i-j - Trip.notebook")
})
