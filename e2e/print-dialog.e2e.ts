import { PDFDocument } from "@cantoo/pdf-lib"
import { expect, type Page, test } from "@playwright/test"
import { seed } from "./seed"

const printButton = (page: Page) => page.getByRole("button", { name: "Print", exact: true })
const pagesLink = (page: Page) => page.getByRole("link", { name: "Open pages PDF" })
const coverLink = (page: Page) => page.getByRole("link", { name: "Open cover PDF" })

/** Opens "Print" and waits for both files; their URLs, pages first. */
async function printFiles(page: Page) {
  await expect(printButton(page)).toBeEnabled()
  await printButton(page).click()
  const links = [pagesLink(page), coverLink(page)]
  for (const link of links) await expect(link).toHaveAttribute("href", /^blob:/)
  return Promise.all(links.map(async (link) => (await link.getAttribute("href")) as string))
}

/** The bytes behind a URL of the page; null when it is gone. */
async function download(page: Page, url: string) {
  const bytes = await page.evaluate(async (url) => {
    const response = await fetch(url).catch(() => null)
    return response && Array.from(new Uint8Array(await response.arrayBuffer()))
  }, url)
  return bytes && Buffer.from(bytes)
}

const pageCount = async (bytes: Buffer | null) =>
  bytes && (await PDFDocument.load(bytes)).getPageCount()

test("Print dialog files and steps", async ({ page }) => {
  await seed(page, "basic")
  await page.getByRole("button", { name: "Open" }).click()
  const [pages, cover] = (await printFiles(page)) as [string, string]

  const dialog = page.getByRole("dialog", { name: "Print “Summer 2027”" })
  await expect(dialog.getByRole("listitem")).toHaveText([
    "Print the pages on A4: two-sided, flip on the long edge.",
    "Print the cover on thick A4: one side.",
    "Cut along the short grey marks.",
    "Fold each strip, with its small number on the outside.",
    "Put the strips inside each other in number order. Number 1 is on the outside.",
    "Wrap the cover around them.",
    "Staple twice on the fold, from the outside, at the two marks.",
    "If you like, trim the open edge so the inner pages do not stick out.",
  ])
  for (const link of [pagesLink(page), coverLink(page)]) {
    await expect(link).toHaveAttribute("target", "_blank")
    await expect(link).toHaveAttribute("rel", "noopener")
  }
  // Two sheets, each with a front and a back.
  expect(await pageCount(await download(page, pages))).toBe(4)
  expect(await pageCount(await download(page, cover))).toBe(1)

  await dialog.getByRole("button", { name: "Close" }).click()
  await expect(dialog).toBeHidden()
  await expect(printButton(page)).toBeFocused()
  expect(await pageCount(await download(page, pages))).toBe(4)

  // New files replace the old ones.
  const [next] = await printFiles(page)
  expect(next).not.toBe(pages)
  expect(await download(page, pages)).toBeNull()
  expect(await download(page, cover)).toBeNull()
})

test("Print dialog puts the picture on the cover", async ({ page }) => {
  await seed(page, "basic-cover")
  await page.getByRole("button", { name: "Open" }).click()
  const [, cover] = (await printFiles(page)) as [string, string]
  // How a PDF holds a JPEG.
  expect((await download(page, cover))?.includes("/DCTDecode")).toBe(true)
})

test("Print is off with no pages", async ({ page }) => {
  await seed(page, "empty")
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await expect(printButton(page)).toBeDisabled()
  await expect(printButton(page)).toHaveAccessibleDescription("0 pages")
})

test("Print dialog when a PDF cannot be made", async ({ page }) => {
  await page.addInitScript(() => {
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (object) => {
      const fails = "pdfFails" in window && window.pdfFails
      if (fails && object instanceof Blob && object.type === "application/pdf") {
        throw new Error("forced by the test")
      }
      return create(object)
    }
  })
  await seed(page, "basic")
  await page.getByRole("button", { name: "Open" }).click()
  await page.evaluate(() => Object.assign(window, { pdfFails: true }))

  const message = "The PDF could not be made. Try again."
  await expect(printButton(page)).toBeEnabled()
  await printButton(page).click()
  await expect(page.getByRole("alert")).toHaveText(message)
  for (const link of [pagesLink(page), coverLink(page)]) {
    await expect(link).toBeDisabled()
    await expect(link).not.toHaveAttribute("href")
    await expect(link).toHaveAccessibleDescription(message)
  }

  await page.evaluate(() => Object.assign(window, { pdfFails: false }))
  await page.getByRole("button", { name: "Close" }).click()
  await printFiles(page)
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("Print dialog", async ({ page }) => {
  const sheet = page.locator('[data-mock-part="sheet"]')
  const drawing = sheet.locator("svg").first()
  const tags = sheet.getByTestId("page-tags").locator("text")
  const rows = page.getByRole("list", { name: "Pages" }).getByRole("listitem")
  // The tab that is left stays for a frame, with a pager of its own.
  const panel = page.getByRole("tabpanel", { name: "A4 sheets" })
  const previous = panel.getByRole("button", { name: "Previous" })
  const next = panel.getByRole("button", { name: "Next" })
  const openSheets = () => page.getByRole("tab", { name: "A4 sheets" }).click()
  /** The pager's text, the tags in strip order, and the marks that only fronts have. */
  const shows = async (label: string, numbers: number[]) => {
    await expect(page.getByText(label, { exact: true })).toBeVisible()
    await expect(tags).toHaveText(numbers.map((number) => `p. ${number}`))
    const marks = drawing.locator('line[stroke="#555"]')
    if (label.endsWith("front")) await expect(marks).not.toHaveCount(0)
    else await expect(marks).toHaveCount(0)
  }

  await seed(page, "basic")
  await page.getByRole("button", { name: "Open" }).click()
  await expect(page.getByRole("tab")).toHaveText(["Pages", "Cover", "A4 sheets"])
  await openSheets()

  await shows("Sheet 1 of 2, front", [12, 1, 10, 3])
  await expect(previous).toBeDisabled()
  await next.click()
  await shows("Sheet 1 of 2, back", [2, 11, 4, 9])
  await expect(drawing).toContainText("3 – 9 Jan 2027")
  await next.click()
  await shows("Sheet 2 of 2, front", [8, 5])
  await next.click()
  await shows("Sheet 2 of 2, back", [6, 7])
  await expect(next).toBeDisabled()

  // Without a week the book fits one sheet, and the pager stays on a back.
  await rows.nth(1).getByRole("button", { name: "Remove" }).click()
  await shows("Sheet 1 of 1, back", [2, 7, 4, 5])
  await expect(next).toBeDisabled()
  await expect(page.getByRole("button", { pressed: true })).toHaveCount(0)
  await previous.click()
  await shows("Sheet 1 of 1, front", [8, 1, 6, 3])

  // An A6 sheet is 330 px wide, and a small window shrinks it without changing its shape.
  const box = async () => {
    const bounds = await sheet.boundingBox()
    return (
      bounds && {
        width: Math.round(bounds.width),
        shape: (bounds.width / bounds.height).toFixed(2),
      }
    )
  }
  const shape = (210 / 297).toFixed(2)
  await expect.poll(box).toStrictEqual({ width: 330, shape })
  await page.setViewportSize({ width: 1280, height: 500 })
  await expect.poll(async () => (await box())?.width).toBeLessThan(300)
  await expect.poll(async () => (await box())?.shape).toBe(shape)
  await expect(next).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 1280, height: 720 })

  // A7 pages lie on their sides.
  await page.getByRole("button", { name: "← Notebooks" }).click()
  await page.getByRole("button", { name: "+ New notebook" }).click()
  await page.getByRole("dialog").getByText("A7", { exact: true }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create" }).click()
  await openSheets()
  await expect(panel.getByRole("heading", { name: "No pages yet" })).toBeVisible()
  await expect(panel.getByText("Add lined pages, weeks or a habit page on the left.")).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(next).toHaveCount(0)
  await page.getByRole("button", { name: "+ Weeks" }).click()
  await page.getByRole("button", { name: "Add", exact: true }).click()
  await expect(drawing.locator('text[transform^="rotate(90"]').first()).toBeAttached()
  await next.click()
  await expect(drawing.locator('text[transform^="rotate(270"]').first()).toBeAttached()
})
