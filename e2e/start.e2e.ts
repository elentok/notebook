import { expect, test } from "@playwright/test"

test("the built page shows the Notebooks heading", async ({ page }) => {
  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Notebooks" })).toBeVisible()
})
