import { expect, type Page, test } from "@playwright/test"
import { seed } from "./seed"

type Counted = Window & { persistCalls: number }

/** Sets what `navigator.storage.persist()` answers, and counts the calls of this load. */
function answerPersist(page: Page, answer: boolean) {
  return page.addInitScript((kept) => {
    const counted = window as unknown as Counted
    counted.persistCalls = 0
    navigator.storage.persist = async () => {
      counted.persistCalls++
      return kept
    }
  }, answer)
}

const calls = (page: Page) => page.evaluate(() => (window as unknown as Counted).persistCalls)

// Large: the note sits on every screen of the built page.
test("Bookmark note", async ({ page }) => {
  const note = page.getByRole("note")
  const text =
    "Chrome may delete your notebooks when the disk is nearly full. Bookmark this page, then reload it."
  const empty = page.getByText("No notebooks yet")
  const editor = page.getByRole("button", { name: "← Notebooks" })
  const card = page.getByRole("listitem")

  await answerPersist(page, false)
  await seed(page, "empty")
  await expect(empty).toBeVisible()
  await expect(note).toHaveText(text)
  await expect(note.getByRole("button")).toHaveCount(0)

  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(editor).toBeVisible()
  await expect(note).toHaveText(text)

  await editor.click()
  await expect(card).toBeVisible()
  await expect(note).toHaveText(text)
  expect(await calls(page)).toBe(1)

  // Runs after the first script, so this answer wins.
  await answerPersist(page, true)
  await page.reload()
  await expect(card).toBeVisible()
  await expect(note).toHaveCount(0)
  expect(await calls(page)).toBe(1)

  await card.getByRole("button", { name: "Open" }).click()
  await expect(editor).toBeVisible()
  await expect(note).toHaveCount(0)

  await editor.click()
  await card.getByRole("button", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(empty).toBeVisible()
  await expect(note).toHaveCount(0)
})
