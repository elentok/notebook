import { readFile, writeFile } from "node:fs/promises"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { setQuota } from "./quota"
import { readStores, seed } from "./seed"

const refused = (reason: string) => `This file was not loaded. ${reason}`

/** A file picked without being written to disk. */
const picked = (content: string) => ({
  name: "bad.notebook",
  mimeType: "application/octet-stream",
  buffer: Buffer.from(content),
})

/** The path of the file that "Save to file" in `within` downloads, checked for its name. */
async function save(page: Page, within: Page | Locator, fileName: string) {
  const download = page.waitForEvent("download")
  await within.getByRole("button", { name: "Save to file" }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe(fileName)
  return file.path()
}

async function load(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent("filechooser")
  await page.getByRole("button", { name: "Load from file…" }).click()
  await (await chooser).setFiles(file)
}

/** The stored bytes of a notebook's picture. */
function pictureBytes(page: Page, id: string) {
  return page.evaluate(async (id) => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const db = await done(indexedDB.open("printable-notebooks"))
    const blob: Blob = await done(db.transaction("pictures").objectStore("pictures").get(id))
    db.close()
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  }, id)
}

// Large: only a real browser downloads a file, decodes its picture and runs out of quota.
test("Backup", async ({ page }, testInfo) => {
  test.setTimeout(120_000)
  // After the seeded notebook's creation, so a loaded one is the newer.
  await page.clock.setFixedTime("2027-06-01T00:00:00")
  await seed(page, "basic-cover")
  const cards = page.getByRole("listitem")
  const message = page.getByRole("alert")
  const loaded = "“Summer 2027” was loaded as a new notebook."
  const buttons = ["Open", "Save to file", "Duplicate", "Rename", "Delete"]
  await expect(cards.getByRole("button")).toHaveText(buttons)
  const file = await save(page, cards, "Summer 2027.notebook")
  await expect(message).toHaveCount(0)

  // Renamed, so the loaded copy is told apart from it.
  await cards.getByRole("button", { name: "Rename" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("textbox", { name: "Name" }).fill("A/B: C")
  await dialog.getByRole("button", { name: "Save" }).click()
  await expect(dialog).toBeHidden()

  await load(page, file)
  await expect(message).toHaveText(loaded)
  await expect(cards).toHaveText([/^Summer 2027A6 · 12 pages/, /^A\/B: C/])
  const { notebooks, pictures } = await readStores(page)
  const original = notebooks.find((notebook) => notebook.id === "summer")
  const copy = notebooks.find((notebook) => notebook.id !== "summer")
  expect(copy).toStrictEqual({
    ...original,
    id: copy.id,
    name: "Summer 2027",
    revision: 1,
    createdAt: copy.createdAt,
  })
  expect(pictures.sort()).toEqual([copy.id, "summer"].sort())
  expect(await pictureBytes(page, copy.id)).toEqual(await pictureBytes(page, "summer"))

  await load(page, file)
  await expect(cards).toHaveCount(3)
  await expect(message).toHaveText(loaded)

  const good = JSON.parse(await readFile(file, "utf8"))
  const pages = Array.from({ length: 129 }, (_, i) => ({ id: `${i}`, kind: "lined" }))
  const tooBig = testInfo.outputPath("too-big.notebook")
  await writeFile(tooBig, JSON.stringify(good).padEnd(30_000_001))
  const bad = [
    [picked("milk"), "It is not a notebook file, or it is damaged."],
    [
      picked(JSON.stringify({ ...good, formatVersion: 2 })),
      "A newer version of this tool saved it.",
    ],
    [
      picked(JSON.stringify({ ...good, notebook: { ...good.notebook, pages } })),
      "It holds more than a notebook can, such as more than 128 pages.",
    ],
    [tooBig, "It is larger than 30 MB."],
  ] as const
  for (const [badFile, reason] of bad) {
    await load(page, badFile)
    await expect(message).toHaveText(refused(reason))
    await expect(cards).toHaveCount(3)
    expect((await readStores(page)).notebooks).toHaveLength(3)
  }

  // In the editor header, and each listed character of the name.
  await cards.filter({ hasText: "A/B: C" }).getByRole("button", { name: "Open" }).click()
  await expect(message).toHaveCount(0)
  await save(page, page, "A-B- C.notebook")
  await page.getByRole("button", { name: "← Notebooks" }).click()

  for (let left = 3; left > 0; left--) {
    await cards.first().getByRole("button", { name: "Delete" }).click()
    await dialog.getByRole("button", { name: "Delete" }).click()
    await expect(cards).toHaveCount(left - 1)
  }
  await load(page, file)
  await expect(message).toHaveText(loaded)
  await expect(cards).toHaveText([/^Summer 2027/])
  await page.reload()
  await expect(cards).toHaveText([/^Summer 2027/])

  // Last, as the full quota may stay for a while after it is lifted.
  await setQuota(page, 1)
  // A load may still succeed until the quota applies, so count before each one.
  let before = 0
  await expect(async () => {
    before = (await readStores(page)).notebooks.length
    await load(page, file)
    await expect(message).toHaveText(
      refused("The browser storage is full. Delete a notebook or free space on the Mac."),
      { timeout: 1000 },
    )
  }).toPass({ timeout: 60_000 })
  await expect(cards).toHaveCount(before)
  const full = await readStores(page)
  expect(full.notebooks).toHaveLength(before)
  expect(full.pictures).toHaveLength(before)
  await expect(page.getByText("Not saved.")).toHaveCount(0)
})
