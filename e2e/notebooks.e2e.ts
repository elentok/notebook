import { expect, test } from "@playwright/test"
import { readStores, seed } from "./seed"

test("Duplicate", async ({ page }) => {
  const cards = page.getByRole("listitem")
  const duplicate = cards
    .filter({ has: page.getByText("Summer 2027", { exact: true }) })
    .getByRole("button", { name: "Duplicate" })
  const both = [/^Summer 2027 \(1\).*12 pages/, /^Summer 2027(?! \().*12 pages/]
  // After the seeded notebook's date, so that the copy is the newer one.
  await page.clock.setFixedTime("2027-02-01T00:00:00.000Z")
  await seed(page, "basic-cover")

  await duplicate.click()
  await expect(cards).toHaveText(both)
  await expect(page.locator('[data-mock-part="message"]')).toHaveCount(0)

  await page.reload()
  await expect(cards).toHaveText(both)
  const { notebooks, pictures } = await readStores(page)
  const rest = notebooks.map(({ id, createdAt, name, revision, ...content }) => content)
  expect(rest[0]).toStrictEqual(rest[1])
  expect(pictures).toHaveLength(2)
  const [first, second] = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("printable-notebooks")
      request.onsuccess = () => resolve(request.result)
    })
    const blobs = await new Promise<Blob[]>((resolve) => {
      const request = db.transaction("pictures").objectStore("pictures").getAll()
      request.onsuccess = () => resolve(request.result)
    })
    db.close()
    return Promise.all(blobs.map(async (blob) => [...new Uint8Array(await blob.arrayBuffer())]))
  })
  expect(first).toEqual(second)

  // As with full storage.
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError")
    }
  })
  await duplicate.click()
  await expect(page.getByRole("alert").filter({ hasText: "not duplicated" })).toHaveText(
    "This notebook was not duplicated. The browser storage is full. Delete a notebook or free space on the Mac.",
  )
  await expect(cards).toHaveCount(2)
})

test("Notebooks", async ({ page }) => {
  const heading = (name: string) => page.getByRole("heading", { name, exact: true })
  const add = page.getByRole("button", { name: "+ New notebook" })
  const back = page.getByRole("button", { name: "← Notebooks" })
  const dialog = page.getByRole("dialog", { name: "New notebook" })
  const name = dialog.getByRole("textbox", { name: "Name" })
  const create = dialog.getByRole("button", { name: "Create" })
  const cards = page.getByRole("listitem")
  const radio = (name: string) => page.getByRole("radio", { name, exact: true })
  // The header's button. Each card has one too.
  const rename = page.getByRole("button", { name: "Rename" })
  const renameDialog = page.getByRole("dialog", { name: "Rename notebook" })
  const renameName = renameDialog.getByRole("textbox", { name: "Name" })
  const save = renameDialog.getByRole("button", { name: "Save" })
  // The screen changes before the write ends, so a reload waits for the database.
  const stored = (expected: string[]) =>
    expect
      .poll(async () =>
        (await readStores(page)).notebooks.map((n) => `${n.name} ${n.size} ${n.firstDay}`).sort(),
      )
      .toStrictEqual(expected)

  await seed(page, "empty")
  await expect(page.getByText("A notebook is kept in this browser.")).toBeVisible()

  await add.click()
  await expect(name).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(add).toBeFocused()

  await add.click()
  await expect(name).toBeFocused()
  await expect(name).toHaveValue("New notebook")
  await expect(dialog.getByRole("radio", { name: "A6" })).toBeChecked()
  await expect(dialog.getByRole("radio", { name: "Sunday" })).toBeChecked()
  await name.fill("   ")
  await expect(create).toBeDisabled()
  await expect(name).toHaveAttribute("required", "")
  await expect(name).toHaveAttribute("maxlength", "60")
  await name.fill("")
  await expect(create).toBeDisabled()
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(dialog).toBeHidden()
  await expect(add).toBeFocused()
  await expect(page.getByText("No notebooks yet")).toBeVisible()

  await add.click()
  await name.fill("First")
  await name.press("Enter")
  await expect(heading("First")).toBeFocused()
  await expect(radio("A6")).toBeChecked()
  await expect(radio("Sunday")).toBeChecked()
  await expect(page.getByText("0 pages", { exact: true })).toBeVisible()
  await back.click()
  await expect(heading("Notebooks")).toBeFocused()

  await add.click()
  await expect(name).toBeFocused()
  await name.fill("Second")
  // One Tab stop per group, changed with the arrow keys.
  await page.keyboard.press("Tab")
  await page.keyboard.press("ArrowRight")
  await expect(dialog.getByRole("radio", { name: "A7" })).toBeChecked()
  await page.keyboard.press("Tab")
  await page.keyboard.press("ArrowRight")
  await expect(dialog.getByRole("radio", { name: "Monday" })).toBeChecked()
  await create.click()
  await expect(heading("Second")).toBeFocused()
  await back.click()
  await expect(cards).toHaveText([/^Second.*A7 · 0 pages/, /^First.*A6 · 0 pages/])

  await cards.filter({ hasText: "Second" }).getByRole("button", { name: "Open" }).click()
  await expect(heading("Second")).toBeFocused()

  await page.reload()
  await expect(cards).toHaveText([/^Second.*A7 · 0 pages/, /^First.*A6 · 0 pages/])
  await expect(heading("Notebooks")).not.toBeFocused()
  await cards.filter({ hasText: "Second" }).getByRole("button", { name: "Open" }).click()
  await expect(radio("A7")).toBeChecked()
  await expect(radio("Monday")).toBeChecked()
  await expect(page.getByRole("button", { name: /Load from file|Delete/ })).toHaveCount(0)

  // Size and week start: one Tab stop each, changed with the arrow keys.
  await rename.focus()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Save to file" })).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(radio("A7")).toBeFocused()
  await page.keyboard.press("ArrowRight")
  await expect(radio("Field Notes")).toBeChecked()
  await page.keyboard.press("Tab")
  await expect(radio("Monday")).toBeFocused()
  await page.keyboard.press("ArrowLeft")
  await expect(radio("Sunday")).toBeChecked()

  // Rename from the header.
  // Each open waits for the dialog's own focus: keys sent before its focus trap starts get lost.
  await rename.click()
  await expect(renameName).toHaveValue("Second")
  await expect(renameName).toBeFocused()
  await renameName.fill("Other")
  await page.keyboard.press("Escape")
  await expect(renameDialog).toBeHidden()
  await expect(rename).toBeFocused()
  await expect(heading("Second")).toBeVisible()
  await rename.click()
  await expect(renameName).toBeFocused()
  await renameName.fill("Header name")
  await renameName.press("Enter")
  await expect(renameDialog).toBeHidden()
  await expect(rename).toBeFocused()
  await expect(heading("Header name")).toBeVisible()

  await stored(["First a6 sunday", "Header name field-notes sunday"])
  await page.reload()
  await expect(cards).toHaveText([/^Header name.*Field Notes · 0 pages/, /^First.*A6 · 0 pages/])
  await cards.filter({ hasText: "Header name" }).getByRole("button", { name: "Open" }).click()
  await expect(radio("Field Notes")).toBeChecked()
  await expect(radio("Sunday")).toBeChecked()
  await back.click()

  // Rename from a card.
  const firstRename = cards.filter({ hasText: "First" }).getByRole("button", { name: "Rename" })
  await firstRename.click()
  await expect(renameName).toHaveValue("First")
  await expect(renameName).toBeFocused()
  await expect(renameName).toHaveAttribute("required", "")
  await expect(renameName).toHaveAttribute("maxlength", "60")
  await expect(renameDialog.getByText("Up to 60 characters.")).toBeVisible()
  await renameName.fill("   ")
  await expect(save).toBeDisabled()
  await renameName.fill("")
  await expect(save).toBeDisabled()
  await renameDialog.getByRole("button", { name: "Cancel" }).click()
  await expect(renameDialog).toBeHidden()
  await expect(firstRename).toBeFocused()
  await firstRename.click()
  await expect(renameName).toBeFocused()
  await renameName.fill("Diary")
  await save.click()
  const renamed = cards.filter({ hasText: "Diary" })
  await expect(renamed.getByRole("button", { name: "Rename" })).toBeFocused()
  await stored(["Diary a6 sunday", "Header name field-notes sunday"])
  await page.reload()
  await expect(cards).toHaveText([/^Header name/, /^Diary/])

  const remove = renamed.getByRole("button", { name: "Delete" })
  const deleteDialog = page.getByRole("dialog", { name: "Delete “Diary”?" })
  const cancel = deleteDialog.getByRole("button", { name: "Cancel" })
  await remove.click()
  await expect(deleteDialog).toContainText(
    "Its pages and cover picture are removed. This cannot be undone.",
  )
  await expect(cancel).toBeFocused()
  await cancel.click()
  await expect(deleteDialog).toBeHidden()
  await expect(remove).toBeFocused()
  await remove.click()
  await expect(cancel).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(deleteDialog).toBeHidden()
  await expect(remove).toBeFocused()
  await expect(cards).toHaveCount(2)

  await remove.click()
  await deleteDialog.getByRole("button", { name: "Delete" }).click()
  await expect(cards).toHaveText([/^Header name/])
  await expect(add).toBeFocused()
  await stored(["Header name field-notes sunday"])
  await page.reload()
  await expect(cards).toHaveText([/^Header name/])

  await cards.getByRole("button", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText("No notebooks yet")).toBeVisible()
  await expect(add).toBeFocused()

  // What the stores hold after a week start change and a delete.
  await stored([])
  await seed(page, "week")
  await cards.getByRole("button", { name: "Open" }).click()
  // The preview and the week's name follow the week start and the size.
  const spread = page.locator('[data-mock-part="spread"]')
  const leftPage = spread.locator("svg").first()
  const pageWidth = async () => (await leftPage.boundingBox())?.width
  const weekRow = page.getByRole("listitem").filter({ hasText: "Week " })
  await page.getByRole("button", { name: "Next" }).click()
  await expect(spread).toContainText("6 – 12 Jun 2027")
  await expect(spread).toContainText("Sun 6")
  await expect.poll(pageWidth).toBeCloseTo(330, 0)
  // The segment's text covers the radio itself.
  await page.getByRole("radiogroup", { name: "Week starts" }).getByText("Monday").click()
  await expect
    .poll(async () => (await readStores(page)).notebooks[0].pages[0].start)
    .toBe("2027-06-07")
  await expect(weekRow).toContainText("7 – 13 Jun 2027")
  await expect(spread).toContainText("7 – 13 Jun 2027")
  await expect(spread).toContainText("Mon 7")
  await page.getByRole("radiogroup", { name: "Size" }).getByText("A7").click()
  // 74 mm at the same scale.
  await expect.poll(pageWidth).toBeCloseTo((74 * 330) / 105, 0)
  await back.click()
  await cards.getByRole("button", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText("No notebooks yet")).toBeVisible()
  await expect
    .poll(async () => {
      const { notebooks, pictures, deleted } = await readStores(page)
      return {
        notebooks: notebooks.length,
        pictures: pictures.length,
        seeded: deleted.includes("seeded"),
      }
    })
    .toStrictEqual({ notebooks: 0, pictures: 0, seeded: true })

  // A record from a newer version is listed, left as it is, and can only be deleted.
  const oldTrip = cards.filter({ hasText: "Old trip" })
  const record = async () => (await readStores(page)).notebooks.find((n) => n.id === "old-trip")
  await seed(page, "basic")
  await expect(cards).toHaveText([/^Summer 2027/, /^Old trip/])
  await expect(oldTrip).toContainText(
    "Cannot be opened. It is damaged, or a newer version saved it.",
  )
  await expect(oldTrip.getByRole("button")).toHaveText(["Delete"])
  const before = await record()
  await page.reload()
  await expect(oldTrip).toBeVisible()
  expect(await record()).toStrictEqual(before)
  await oldTrip.getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("dialog", { name: "Delete “Old trip”?" })
    .getByRole("button", { name: "Delete" })
    .click()
  await expect(cards).toHaveText([/^Summer 2027/])
  await expect.poll(record).toBeUndefined()
})
