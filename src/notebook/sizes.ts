import type { Size } from "./types"

/** Page width and height are in mm. */
export const SIZES: Record<
  Size,
  { label: string; width: number; height: number; stripsPerSheet: number }
> = {
  a6: { label: "A6", width: 105, height: 148, stripsPerSheet: 2 },
  a7: { label: "A7", width: 74, height: 105, stripsPerSheet: 4 },
  "field-notes": { label: "Field Notes", width: 89, height: 140, stripsPerSheet: 2 },
  passport: { label: "Passport", width: 89, height: 124, stripsPerSheet: 2 },
}
