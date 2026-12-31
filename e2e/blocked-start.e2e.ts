import { expect, type Page, test } from "@playwright/test"

/** Makes every open of the database fail, and the page not be kept. */
function failOpen(page: Page, errorName: string) {
  return page.addInitScript((name) => {
    indexedDB.open = () => {
      throw new DOMException("forced by the test", name)
    }
    navigator.storage.persist = async () => false
  }, errorName)
}

// Large: the whole start screen, with the failure forced in a real browser.
test("Blocked start", async ({ page }) => {
  const message = page.getByRole("alert")
  const buttons = ["Load from file…", "+ New notebook"].map((name) =>
    page.getByRole("button", { name }),
  )
  const expectBlocked = async (text: string) => {
    await expect(message).toHaveText(text)
    for (const button of buttons) {
      await expect(button).toBeDisabled()
      await expect(button).toHaveAccessibleDescription(text)
    }
    await expect(page.getByRole("list")).toHaveCount(0)
    await expect(page.getByText("No notebooks yet")).toHaveCount(0)
    await expect(page.getByRole("note")).toHaveCount(0)
  }

  await failOpen(page, "UnknownError")
  await page.goto("/")
  await expectBlocked(
    "This browser does not let the page save, so editing is off. Allow site data for 127.0.0.1:4178 in Chrome, then reload.",
  )

  // Runs after the first script, so this error wins.
  await failOpen(page, "QuotaExceededError")
  await page.reload()
  await expectBlocked(
    "The disk is full, so the page cannot open your notebooks. Free space on the Mac, then reload.",
  )
})
