import { expect, type Page, test } from "@playwright/test"
import { readStores, seed } from "./seed"

const CHANGED =
  "This notebook was changed in another tab. It was reloaded, and your last change was not saved."

const message = (page: Page) => page.getByRole("alert")
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true })
const open = (page: Page) => page.getByRole("button", { name: "Open", exact: true }).click()
const toList = (page: Page) => page.getByRole("button", { name: "← Notebooks" }).click()

/** On a list card or in the editor, with the dialog left open. */
async function typeName(page: Page, name: string) {
  await page.getByRole("button", { name: "Rename", exact: true }).first().click()
  await page.getByRole("dialog").getByRole("textbox", { name: "Name" }).fill(name)
}

async function rename(page: Page, name: string) {
  await typeName(page, name)
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click()
  await expect(page.getByRole("dialog")).toBeHidden()
}

const storedNames = async (page: Page) =>
  (await readStores(page)).notebooks.map((notebook) => notebook.name).sort()

// Large: only a real browser has two tabs on one database.
test("Two tabs", async ({ context, page: first }) => {
  await seed(first, "basic-cover")
  const second = await context.newPage()
  await second.goto("/")
  const cards = second.getByRole("listitem")

  await rename(first, "Renamed")
  await expect(cards).toContainText("Renamed")

  await first.getByRole("button", { name: "+ New notebook" }).click()
  await first.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(cards).toHaveCount(2)
  await toList(first)
  await first
    .getByRole("listitem")
    .filter({ hasText: "New notebook" })
    .getByRole("button", { name: "Delete" })
    .click()
  await first.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(cards).toHaveCount(1)

  // The other tab's editor follows: page count and cover picture.
  await open(first)
  await open(second)
  await second.getByRole("tab", { name: "Cover" }).click()
  const remove = second.getByRole("button", { name: "Remove picture" })
  await expect(remove).toBeEnabled()
  await first.getByRole("button", { name: "+ Lined pages" }).click()
  await first.getByRole("button", { name: "Add", exact: true }).click()
  await first.getByRole("tab", { name: "Cover" }).click()
  await first.getByRole("button", { name: "Remove picture" }).click()
  await first.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click()
  await expect(remove).toBeDisabled()
  const rows = (page: Page) => page.getByRole("list", { name: "Pages" }).getByRole("listitem")
  await expect(rows(second)).toHaveCount(await rows(first).count())
  await expect(message(second)).toBeHidden()

  // An open dialog closes, and what was typed in it is not saved.
  await typeName(second, "Typed here")
  await rename(first, "From the first")
  await expect(second.getByRole("dialog")).toBeHidden()
  await expect(message(second)).toHaveText(CHANGED)
  await expect(heading(second, "From the first")).toBeVisible()
  expect(await storedNames(first)).toEqual(["From the first"])
  await toList(second)
  await expect(message(second)).toBeHidden()

  // A tab that has not heard of the newer copy is refused when it saves.
  const deaf = await context.newPage()
  await deaf.addInitScript(() => {
    window.BroadcastChannel = class extends BroadcastChannel {
      set onmessage(_: BroadcastChannel["onmessage"]) {}
    }
  })
  await deaf.goto("/")
  // The refused save's message takes the place of a refused file's.
  const chooser = deaf.waitForEvent("filechooser")
  await deaf.getByRole("button", { name: "Load from file…" }).click()
  await (await chooser).setFiles({
    name: "bad.notebook",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("milk"),
  })
  await expect(message(deaf)).toContainText("This file was not loaded.")
  await rename(first, "On the list")
  await rename(deaf, "Lost")
  await expect(message(deaf)).toHaveText(CHANGED)
  await open(deaf)
  await rename(first, "Newer")
  await rename(deaf, "Older")
  await expect(message(deaf)).toHaveText(CHANGED)
  await expect(heading(deaf, "Newer")).toBeVisible()
  expect(await storedNames(first)).toEqual(["Newer"])
  await deaf.close()

  await open(second)
  await toList(first)
  await first.getByRole("button", { name: "Delete" }).click()
  await first.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(message(second)).toHaveText("“Newer” was deleted in another tab.")
  await expect(heading(second, "Notebooks")).toBeFocused()
  await expect(second.getByText("No notebooks yet")).toBeVisible()
})
