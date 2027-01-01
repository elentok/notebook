import { expect, type Page, test } from "@playwright/test"
import { readStores } from "./seed"

const DEMO = /^Demo notebookA6 · 16 pages/

const remove = async (page: Page) => {
  await page.getByRole("button", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
}

// Large: the built page fetches the picture, and only a real browser decodes and prints it.
test("Demo notebook", async ({ context, page }) => {
  const cards = page.getByRole("listitem")
  const empty = page.getByText("No notebooks yet")

  // With no picture the page starts as usual, and the next visit tries again.
  await page.route("**/*.jpg", (route) => route.abort())
  await page.goto("/")
  await expect(empty).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
  const intro = page.getByText("Make your own pocket notebook:")
  await expect(intro).toBeVisible()
  await page.unroute("**/*.jpg")

  await page.reload()
  await expect(cards).toHaveText([DEMO])
  await expect(intro).toBeVisible()
  await expect(page.getByRole("heading", { name: "Notebooks" })).toBeVisible()
  const second = await context.newPage()
  await second.goto("/")
  await expect(second.getByRole("listitem")).toHaveText([DEMO])
  await second.close()
  expect((await readStores(page)).pictures).toEqual(["demo"])

  await page.getByRole("button", { name: "Open" }).click()
  await page.getByRole("tab", { name: "Cover" }).click()
  await expect(page.locator("[data-mock-part=cover] svg image")).toHaveCount(1)
  await page.getByRole("button", { name: "Print", exact: true }).click()
  for (const name of ["Open pages PDF", "Open cover PDF"]) {
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", /^blob:/)
  }
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()
  await page.getByRole("button", { name: "← Notebooks" }).click()

  await remove(page)
  await expect(empty).toBeVisible()
  await expect.poll(async () => (await readStores(page)).deleted).toEqual(["demo"])
  await page.reload()
  await expect(empty).toBeVisible()
  await expect(cards).toHaveCount(0)
})

test("Demo notebook is not added when a notebook is stored", async ({ page }) => {
  const cards = page.getByRole("listitem")
  await page.goto("/")
  await expect(cards).toHaveText([DEMO])

  // As someone who made a notebook before there was a demo, and never deleted one.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("printable-notebooks")
      request.onsuccess = () => resolve(request.result)
    })
    const tx = db.transaction(["notebooks", "pictures"], "readwrite")
    const notebooks = tx.objectStore("notebooks")
    const request = notebooks.get("demo")
    request.onsuccess = () => {
      notebooks.put({ ...request.result, id: "mine", name: "Mine" })
      notebooks.delete("demo")
      tx.objectStore("pictures").delete("demo")
    }
    await new Promise((resolve) => {
      tx.oncomplete = resolve
    })
    db.close()
  })
  await page.reload()

  await expect(cards).toHaveText([/^Mine/])
})
