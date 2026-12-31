import { expect, test } from "vitest"
import { isAcceptedFile, storedSize } from "./picture"

test("accepts JPEG, PNG and WebP files of up to 30,000,000 bytes", () => {
  const accepted = (type: string, size = 1) => isAcceptedFile({ type, size })

  expect(["image/jpeg", "image/png", "image/webp"].filter((type) => accepted(type))).toEqual([
    "image/jpeg",
    "image/png",
    "image/webp",
  ])
  expect(["image/gif", "text/plain", ""].filter((type) => accepted(type))).toEqual([])
  expect(accepted("image/jpeg", 30_000_000)).toBe(true)
  expect(accepted("image/jpeg", 30_000_001)).toBe(false)
})

test("caps the long side at 3000, keeping the shape and never enlarging", () => {
  expect(storedSize(6000, 4000)).toEqual({ width: 3000, height: 2000 })
  expect(storedSize(2000, 8000)).toEqual({ width: 750, height: 3000 })
  expect(storedSize(3000, 1000)).toEqual({ width: 3000, height: 1000 })
  expect(storedSize(40, 30)).toEqual({ width: 40, height: 30 })
})
