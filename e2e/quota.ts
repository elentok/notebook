import type { Page } from "@playwright/test"

/**
 * Makes the browser storage full, or with no size lifts that. Chrome keeps the free space for up to
 * 30 s, so a new quota may not apply at once: retry the write.
 */
export async function setQuota(page: Page, quotaSize?: number) {
  const session = await page.context().newCDPSession(page)
  await session.send("Storage.overrideQuotaForOrigin", {
    origin: new URL(page.url()).origin,
    quotaSize,
  })
}
