import { expect, type Page, test } from "@playwright/test"
import { readStores, seed } from "./seed"

const REFUSED = "This file was not added. Choose a JPEG, PNG or WebP picture of up to 30 MB."

type Picture = { name: string; mimeType: string; buffer: Buffer }

/** A picture drawn on a canvas in the page: its left half in `color`, its right half empty. */
async function picture(
  page: Page,
  type: "image/png" | "image/jpeg" | "image/webp",
  width: number,
  height: number,
  color = "#ff0000",
): Promise<Picture> {
  const url = await page.evaluate(
    ({ type, width, height, color }) => {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext("2d") as CanvasRenderingContext2D
      context.fillStyle = color
      context.fillRect(0, 0, width / 2, height)
      return canvas.toDataURL(type)
    },
    { type, width, height, color },
  )
  const name = `picture.${type.slice("image/".length)}`
  return { name, mimeType: type, buffer: Buffer.from(url.split(",")[1], "base64") }
}

/** Adds an EXIF segment that holds only the orientation, right after the JPEG's start marker. */
function oriented(jpeg: Picture, orientation: number): Picture {
  // biome-ignore format: one TIFF field per line
  const exif = [
    0x45, 0x78, 0x69, 0x66, 0, 0, // "Exif"
    0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, // big-endian TIFF, first directory at 8
    0, 1, // one entry
    0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, // Orientation, one SHORT
    0, 0, 0, 0, // no next directory
  ]
  const segment = Buffer.from([0xff, 0xe1, 0, exif.length + 2, ...exif])
  const buffer = Buffer.concat([jpeg.buffer.subarray(0, 2), segment, jpeg.buffer.subarray(2)])
  return { ...jpeg, buffer }
}

/** The stored picture of the seeded notebook, decoded; null when there is none. */
function stored(page: Page) {
  return page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const db = await done(indexedDB.open("printable-notebooks"))
    const blob: Blob | undefined = await done(
      db.transaction("pictures").objectStore("pictures").get("summer"),
    )
    db.close()
    if (!blob) return null
    const bitmap = await createImageBitmap(blob)
    const canvas = document.createElement("canvas")
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext("2d") as CanvasRenderingContext2D
    context.drawImage(bitmap, 0, 0)
    // JPEG shifts colours a little, so each channel is rounded to off or full.
    const at = (x: number, y: number) =>
      [...context.getImageData(bitmap.width * x, bitmap.height * y, 1, 1).data.slice(0, 3)]
        .map((channel) => (channel > 127 ? "f" : "0"))
        .join("")
    return {
      type: blob.type,
      width: bitmap.width,
      height: bitmap.height,
      left: at(0.25, 0.5),
      right: at(0.75, 0.5),
      top: at(0.5, 0.25),
      bottom: at(0.5, 0.75),
    }
  })
}

async function coverSettings(page: Page) {
  const { notebooks } = await readStores(page)
  return notebooks[0].cover
}

const preview = (page: Page) => page.locator("[data-mock-part=cover] svg")

/** x, y, width and height of the drawn picture, in mm; null with none. */
function imageBox(page: Page) {
  return preview(page).evaluate((svg) => {
    const image = svg.querySelector("image")
    return (
      image &&
      ["x", "y", "width", "height"].map(
        (name) => Math.round(Number(image.getAttribute(name)) * 100) / 100,
      )
    )
  })
}

/** The drawn picture's own size, and whether it is dark or light. */
function shot(page: Page) {
  return preview(page)
    .locator("image")
    .evaluate(async (element) => {
      const image = new Image()
      image.src = element.getAttribute("href") as string
      await image.decode()
      const canvas = new OffscreenCanvas(1, 1)
      const context = canvas.getContext("2d") as OffscreenCanvasRenderingContext2D
      context.drawImage(image, 0, 0, 1, 1)
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data
      const tone = red + green + blue > 3 * 127 ? "light" : "dark"
      return `${image.naturalWidth}x${image.naturalHeight} ${tone}`
    })
}

type Look = {
  /** Of one page, in mm */
  page: [number, number]
  words: string[]
  picture: "400x300 dark" | "300x420 light" | null
}

async function expectCover(page: Page, { page: [width, height], words, picture }: Look) {
  const svg = preview(page)
  await expect(svg).toHaveAttribute("viewBox", `0 0 ${2 * width} ${height}`)
  await expect(svg.locator("text")).toHaveText(words)
  await expect(svg.locator("line[stroke='#9a9a9a']")).toHaveCount(2 - words.length)
  await expect(svg.locator("rect[stroke='#333']")).toHaveCount(1)
  await expect(svg.locator("line[stroke='#999']")).toHaveCount(2)
  await expect(svg.locator("line[stroke='#888']")).toHaveCount(1)
  await expect(svg.locator("image")).toHaveCount(picture ? 1 : 0)
  if (picture) await expect.poll(() => shot(page)).toBe(picture)
}

const sliders = (page: Page) => ({
  x: page.getByRole("slider", { name: "Left and right" }),
  y: page.getByRole("slider", { name: "Up and down" }),
  zoom: page.getByRole("slider", { name: "Zoom" }),
})

async function expectNoPicture(page: Page) {
  await expect(preview(page).locator("image")).toHaveCount(0)
  await expect(preview(page).locator("rect").first()).toHaveAttribute("fill", "#fff")
  for (const slider of Object.values(sliders(page))) {
    await expect(slider).toBeDisabled()
    await expect(slider).toHaveAccessibleDescription("Choose picture…")
  }
}

async function openNotebook(page: Page, name: string) {
  await page
    .getByRole("listitem")
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByRole("button", { name: "Open" })
    .click()
  await page.getByRole("tab", { name: "Cover" }).click()
}

/** From now on, `method` throws on the pictures store, as with full storage. */
function failPictureWrites(page: Page, method: "put" | "delete") {
  return page.evaluate((method) => {
    type Write = (this: IDBObjectStore, ...args: unknown[]) => IDBRequest
    const store = IDBObjectStore.prototype as unknown as Record<string, Write>
    const real = store[method]
    store[method] = function (...args) {
      if (this.name === "pictures") throw new DOMException("full", "QuotaExceededError")
      return real.apply(this, args)
    }
  }, method)
}

// The question follows what is on screen, which after a failed save is not what is stored.
test("Cover: a picture that could not be saved", async ({ page, browser }) => {
  const pick = async (on: Page, color: string) =>
    on.locator("input[type=file]").setInputFiles(await picture(on, "image/png", 40, 20, color))

  await test.step("on screen but not stored: asks", async () => {
    await seed(page, "basic")
    await openNotebook(page, "Summer 2027")
    await failPictureWrites(page, "put")
    await pick(page, "#ff0000")
    await expect(preview(page).locator("image")).toHaveCount(1)
    await pick(page, "#0000ff")
    await expect(page.getByRole("dialog")).toContainText("Replace the cover picture?")
  })

  await test.step("stored but not on screen: does not ask", async () => {
    const fresh = await (await browser.newContext()).newPage()
    await seed(fresh, "basic-cover")
    await openNotebook(fresh, "Summer 2027")
    await expect(preview(fresh).locator("image")).toHaveCount(1)
    await failPictureWrites(fresh, "delete")
    await fresh.getByRole("button", { name: "Remove picture" }).click()
    await fresh.getByRole("dialog").getByRole("button", { name: "Remove" }).click()
    await expect(fresh.getByRole("dialog")).toBeHidden()
    await expectNoPicture(fresh)
    await pick(fresh, "#0000ff")
    await expect(preview(fresh).locator("image")).toHaveCount(1)
    await expect(fresh.getByRole("dialog")).toBeHidden()
  })
})

// Large: real decoding and encoding, dialog focus and a reload from the browser's database.
test("Cover", async ({ page, browser }) => {
  await seed(page, "empty")
  // A moved and zoomed cover with no pages, so that a new picture has something to reset.
  const moved = { name: "Mine", date: "May", x: 0.5, y: -0.5, zoom: 2 }
  await page.evaluate(async (cover) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("printable-notebooks")
      request.onsuccess = () => resolve(request.result)
    })
    const tx = db.transaction("notebooks", "readwrite")
    tx.objectStore("notebooks").put({
      schemaVersion: 1,
      id: "summer",
      revision: 1,
      createdAt: "2027-01-01T00:00:00.000Z",
      name: "Summer 2027",
      size: "a6",
      firstDay: "sunday",
      pages: [],
      cover,
    })
    await new Promise((resolve) => {
      tx.oncomplete = resolve
    })
    db.close()
  }, moved)
  await page.reload()

  const openCover = async () => {
    await page.getByRole("button", { name: "Open" }).click()
    await page.getByRole("tab", { name: "Cover" }).click()
  }
  const choose = page.getByRole("button", { name: "Choose picture…" })
  const remove = page.getByRole("button", { name: "Remove picture" })
  const pick = (file: Picture) => page.locator("input[type=file]").setInputFiles(file)
  const dialog = page.getByRole("dialog")
  const cancel = dialog.getByRole("button", { name: "Cancel" })

  await openCover()
  await expect(page.getByRole("tab")).toHaveText(["Pages", "Cover", "A4 sheets"])
  await expect(page.getByText("No pages yet")).toBeHidden()
  await expect(remove).toBeDisabled()
  await expect(remove).toHaveAccessibleDescription("Choose picture…")
  await expectCover(page, { page: [105, 148], words: ["Mine", "May"], picture: null })
  await expectNoPicture(page)

  // A large transparent PNG: scaled down, and white where it was empty.
  await pick(await picture(page, "image/png", 4000, 2000))
  await expect(remove).toBeEnabled()
  // Centred at 1x: a 2:1 picture around 216 x 154 mm.
  const centred = [-49, -3, 308, 154]
  await expect.poll(() => imageBox(page)).toEqual(centred)
  const large = {
    type: "image/jpeg",
    width: 3000,
    height: 1500,
    left: "f00",
    right: "fff",
  }
  await expect.poll(() => stored(page)).toMatchObject(large)
  expect(await coverSettings(page)).toEqual({ ...moved, x: 0, y: 0, zoom: 1 })

  await page.reload()
  await openCover()
  await expect(remove).toBeEnabled()

  // Each refused file shows the message and keeps the stored picture.
  const small = await picture(page, "image/webp", 40, 20, "#0000ff")
  const refused = [
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") },
    { name: "moving.gif", mimeType: "image/gif", buffer: small.buffer },
    { name: "huge.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(30_000_001) },
    { name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0]) },
  ]
  for (const file of refused) {
    await pick(file)
    await expect(page.getByText(REFUSED)).toBeVisible()
    await expect(dialog).toBeHidden()
    // The next pick takes the message away, here one that then asks.
    await pick(small)
    await expect(dialog).toContainText("Replace the cover picture?")
    await expect(page.getByText(REFUSED)).toBeHidden()
    await cancel.click()
    await expect(dialog).toBeHidden()
  }
  expect(await stored(page)).toMatchObject(large)

  await pick(refused[0])
  await expect(page.getByText(REFUSED)).toBeVisible()
  await page.getByRole("tab", { name: "Pages" }).click()
  await page.getByRole("tab", { name: "Cover" }).click()
  await expect(remove).toBeEnabled()
  await expect(page.getByText(REFUSED)).toBeHidden()

  // Replace: Escape and Cancel keep the old picture, and the same file can be picked again.
  await pick(small)
  await expect(dialog).toContainText("The old picture is removed from this notebook.")
  await expect(cancel).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(choose).toBeFocused()
  await pick(small)
  await cancel.click()
  // A pick while the dialog is still closing, which no file chooser allows, loses the focus.
  await expect(dialog).toBeHidden()
  await expect(choose).toBeFocused()
  expect(await stored(page)).toMatchObject(large)

  await sliders(page).zoom.fill("2")
  await sliders(page).x.fill("1")
  await expect.poll(() => imageBox(page)).not.toEqual(centred)
  await pick(small)
  await dialog.getByRole("button", { name: "Replace" }).click()
  await expect(dialog).toBeHidden()
  await expect(choose).toBeFocused()
  await expect.poll(() => imageBox(page)).toEqual(centred)
  await expect(sliders(page).x).toHaveValue("0")
  await expect(sliders(page).zoom).toHaveValue("1")
  // Not enlarged.
  await expect
    .poll(() => stored(page))
    .toMatchObject({ type: "image/jpeg", width: 40, height: 20, left: "00f", right: "fff" })

  // Orientation 6 is a quarter turn clockwise: the red left half ends up on top.
  await pick(oriented(await picture(page, "image/jpeg", 40, 20), 6))
  await dialog.getByRole("button", { name: "Replace" }).click()
  await expect
    .poll(() => stored(page))
    .toMatchObject({ width: 20, height: 40, top: "f00", bottom: "000" })

  // Remove: Escape and Cancel keep the picture.
  await remove.click()
  await expect(dialog).toContainText("Remove the cover picture?")
  await expect(dialog).toContainText("The cover will be white until you choose a picture again.")
  await expect(cancel).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(remove).toBeFocused()
  await remove.click()
  await cancel.click()
  await expect(remove).toBeFocused()
  expect(await stored(page)).not.toBeNull()

  await remove.click()
  await dialog.getByRole("button", { name: "Remove" }).click()
  await expect(dialog).toBeHidden()
  await expect(remove).toBeDisabled()
  await expect(remove).toHaveAccessibleDescription("Choose picture…")
  await expect(choose).toBeFocused()
  await expect.poll(() => stored(page)).toBeNull()
  await expectNoPicture(page)

  // A seed needs an empty database, so each one gets its own browser context.
  const seeded = async (scenario: "basic-cover" | "empty-cover" | "covers") => {
    const fresh = await (await browser.newContext()).newPage()
    await seed(fresh, scenario)
    return fresh
  }

  await test.step("basic-cover: pages, a picture and no words", async () => {
    const page = await seeded("basic-cover")
    await page.setViewportSize({ width: 1280, height: 1000 })
    await openNotebook(page, "Summer 2027")
    const a6 = { page: [105, 148] as [number, number], picture: "400x300 dark" as const }
    await expectCover(page, { ...a6, words: [] })
    expect((await readStores(page)).notebooks[0].pages).toHaveLength(7)

    // 600 px wide, and smaller with less room, in the same shape.
    const size = async () => (await preview(page).boundingBox()) ?? { width: 0, height: 0 }
    // Polled: a resize reaches the layout a frame later.
    await expect.poll(async () => (await size()).width).toBeCloseTo(600, 0)
    await page.setViewportSize({ width: 1280, height: 640 })
    await expect.poll(async () => (await size()).width).toBeLessThan(500)
    const small = await size()
    expect(small.width / small.height).toBeCloseTo(210 / 148, 1)
    await page.setViewportSize({ width: 1280, height: 1000 })

    // The staple marks and the fold line.
    const ends = (color: string) =>
      preview(page)
        .locator(`line[stroke='${color}']`)
        .evaluateAll((lines) =>
          lines.map((line) => ["x1", "y1", "y2"].map((name) => Number(line.getAttribute(name)))),
        )
    expect(await ends("#999")).toEqual([
      [105, 34.5, 39.5],
      [105, 108.5, 113.5],
    ])
    expect(await ends("#888")).toEqual([[105, 0, 148]])

    // Tab goes down the preview's controls.
    const { x, y, zoom } = sliders(page)
    const name = page.getByRole("textbox", { name: "Name on the cover" })
    const date = page.getByRole("textbox", { name: "Date on the cover" })
    const show = page.getByRole("checkbox", { name: "Show name and date box" })
    await expect(show).toBeChecked()
    await page.getByRole("tab", { name: "Cover" }).focus()
    for (const control of [
      page.getByRole("button", { name: "Choose picture…" }),
      page.getByRole("button", { name: "Remove picture" }),
      page.getByRole("button", { name: "AI prompt…" }),
      show,
      name,
      date,
      x,
      y,
      zoom,
    ]) {
      await page.keyboard.press("Tab")
      await expect(control).toBeFocused()
    }

    // 4:3 around 216 x 154 mm.
    await expect.poll(() => imageBox(page)).toEqual([-3, -7, 216, 162])
    await zoom.fill("2")
    await expect.poll(() => imageBox(page)).toEqual([-111, -88, 432, 324])
    await x.fill("1")
    await expect.poll(() => imageBox(page)).toEqual([-219, -88, 432, 324])
    await y.fill("-1")
    await expect.poll(() => imageBox(page)).toEqual([-219, -3, 432, 324])

    const nameSize = () =>
      preview(page)
        .locator("text")
        .first()
        .evaluate((text) => Number.parseFloat((text as SVGTextElement).style.fontSize))
    await name.fill("Summer")
    await expectCover(page, { ...a6, words: ["Summer"] })
    expect(await nameSize()).toBe(8)
    await name.fill("Notes from the long road north")
    await date.fill("2027")
    await expectCover(page, { ...a6, words: ["Notes from the long road north", "2027"] })
    expect(await nameSize()).toBeLessThan(8)

    const typed = { name: "Notes from the long road north", date: "2027", x: 1, y: -1, zoom: 2 }
    await expect.poll(() => coverSettings(page)).toEqual(typed)

    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await page.getByRole("button", { name: "AI prompt…" }).click()
    const prompt = page.getByRole("textbox", { name: "AI image prompt" })
    await expect(prompt).toHaveValue(/2551 × 1819 pixel image/)
    await page.getByRole("button", { name: "Copy prompt" }).click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(await prompt.inputValue())
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click()

    await page.reload()
    await openNotebook(page, "Summer 2027")
    await expect(name).toHaveValue(typed.name)
    await expect(date).toHaveValue("2027")
    await expect(x).toHaveValue("1")
    await expect(y).toHaveValue("-1")
    await expect(zoom).toHaveValue("2")
    await expect.poll(() => imageBox(page)).toEqual([-219, -3, 432, 324])

    // Hidden: the box and its words go, the staple marks stay, and the text is kept.
    const label = preview(page).locator("rect[stroke='#333']")
    await page.getByText("Show name and date box").click()
    await expect(show).not.toBeChecked()
    await expect(label).toHaveCount(0)
    await expect(preview(page).locator("text")).toHaveCount(0)
    await expect(preview(page).locator("line[stroke='#999']")).toHaveCount(2)
    await expect(name).toBeDisabled()
    await expect(date).toBeDisabled()
    await expect(name).toHaveAccessibleDescription("Show name and date box")
    await expect.poll(() => coverSettings(page)).toEqual({ ...typed, hideLabel: true })
    await page.reload()
    await openNotebook(page, "Summer 2027")
    await expect(show).not.toBeChecked()
    await expect(label).toHaveCount(0)
    await page.getByText("Show name and date box").click()
    await expect(name).toHaveValue(typed.name)
    await expectCover(page, { ...a6, words: [typed.name, "2027"] })
  })

  await test.step("empty-cover: no pages, a picture and words", async () => {
    const page = await seeded("empty-cover")
    await openNotebook(page, "Summer 2027")
    await expectCover(page, {
      page: [105, 148],
      words: ["Summer 2027", "Jan – Mar"],
      picture: "400x300 dark",
    })
    expect((await readStores(page)).notebooks[0].pages).toHaveLength(0)
  })

  const typed = ["Summer in Galilee", "2027"]
  const dark = "400x300 dark"
  const covers: Record<string, Look> = {
    "a6-typed": { page: [105, 148], words: typed, picture: dark },
    "field-notes-typed": { page: [89, 140], words: typed, picture: dark },
    "passport-typed": { page: [89, 124], words: typed, picture: dark },
    "a7-typed": { page: [74, 105], words: typed, picture: dark },
    "a6-light-picture": { page: [105, 148], words: typed, picture: "300x420 light" },
    "a6-long-words": {
      page: [105, 148],
      words: ["Notes from the long road north", "January to March 2027"],
      picture: dark,
    },
    "a6-empty-words": { page: [105, 148], words: [], picture: dark },
    "a7-no-picture": { page: [74, 105], words: typed, picture: null },
    "a7-no-picture-empty": { page: [74, 105], words: [], picture: null },
  }
  const many = await seeded("covers")
  for (const [name, look] of Object.entries(covers)) {
    await test.step(`covers: ${name}`, async () => {
      await openNotebook(many, name)
      await expectCover(many, look)
      await many.getByRole("button", { name: "← Notebooks" }).click()
    })
  }
})
