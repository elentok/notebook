import { readFile } from "node:fs/promises"
import { expect, type Page, test } from "@playwright/test"
import { setQuota } from "./quota"
import { readStores, seed } from "./seed"

const warning = (page: Page) => page.getByRole("alert").filter({ hasText: "Not saved." })
const heading = (page: Page, name: string) => page.getByRole("heading", { name })

/** In the editor. */
async function rename(page: Page, name: string) {
  await page.getByRole("button", { name: "Rename", exact: true }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("textbox", { name: "Name" }).fill(name)
  await dialog.getByRole("button", { name: "Save" }).click()
  await expect(dialog).toBeHidden()
}

/** Renames until the warning shows or goes. Resolves with the last name. */
async function renameUntil(page: Page, state: "visible" | "hidden") {
  let count = 0
  let name = ""
  await expect(async () => {
    name = `Warning ${state} ${++count}`
    await rename(page, name)
    await expect(warning(page)).toBeVisible({ visible: state === "visible", timeout: 1000 })
  }).toPass({ timeout: 60_000 })
  return name
}

/** The notebook names and picture keys, once nothing is left to write. */
const stored = async (page: Page) => {
  const { notebooks, pictures } = await readStores(page)
  return { names: notebooks.map((notebook) => notebook.name).sort(), pictures }
}

// Large: only a real browser runs out of quota and asks before leaving.
test("Save error", async ({ page }) => {
  test.setTimeout(180_000)
  await seed(page, "basic-cover")
  await page.getByRole("button", { name: "Open" }).click()

  await setQuota(page, 1)
  const unsaved = await renameUntil(page, "visible")
  await expect(warning(page)).toHaveText(
    "Not saved. The browser storage is full. Delete a notebook or free space on the Mac. You can still print.",
  )

  await page.getByRole("button", { name: "← Notebooks" }).click()
  await expect(warning(page)).toBeVisible()
  await expect(page.getByRole("listitem")).toContainText(unsaved)
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Save to file" }).click()
  const backup = JSON.parse(await readFile(await (await download).path(), "utf8"))
  expect(backup.notebook.name).toBe(unsaved)
  expect(backup.picture).toEqual(expect.any(String))
  await page.getByRole("button", { name: "Open" }).click()
  await expect(heading(page, unsaved)).toBeVisible()

  await page.getByRole("button", { name: "Print", exact: true }).click()
  for (const name of ["Open pages PDF", "Open cover PDF"]) {
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", /^blob:/)
  }
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()

  const question = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const asked = await question
  expect(asked.type()).toBe("beforeunload")
  await asked.dismiss()

  await setQuota(page)
  const saved = await renameUntil(page, "hidden")
  await expect.poll(() => stored(page)).toEqual({ names: [saved], pictures: ["summer"] })
  await page.reload()
  await expect(page.getByRole("listitem")).toContainText(saved)

  // As Chrome does when it removes the data.
  await page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const db = await done(indexedDB.open("printable-notebooks"))
    const tx = db.transaction(["notebooks", "pictures"], "readwrite")
    await Promise.all([
      done(tx.objectStore("notebooks").delete("summer")),
      done(tx.objectStore("pictures").delete("summer")),
    ])
    db.close()
  })
  await expect.poll(() => stored(page)).toEqual({ names: [], pictures: [] })
  await page.getByRole("button", { name: "Open" }).click()
  await rename(page, "Back again")
  await expect.poll(() => stored(page)).toEqual({ names: ["Back again"], pictures: ["summer"] })
  await expect(warning(page)).toBeHidden()

  let questions = 0
  page.on("dialog", (dialog) => {
    questions++
    void dialog.accept()
  })
  await page.reload()
  await expect(page.getByRole("listitem")).toContainText("Back again")
  await expect(page.getByRole("listitem")).toContainText("12 pages")
  // Chrome asks only after a click on this load of the page.
  await page.getByRole("button", { name: "Open" }).click()
  const closed = page.waitForEvent("close")
  await page.close({ runBeforeUnload: true })
  await closed
  expect(questions).toBe(0)
})
