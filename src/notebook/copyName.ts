import { MAX_NAME_LENGTH } from "./limits"

/** The name of a duplicate: the first " (n)" that is not in `taken`, within the length limit. */
export function copyName(name: string, taken: string[]): string {
  // Up to 3 digits is a counter; more, such as a year, is part of the name.
  const base = name.replace(/ \(\d{1,3}\)$/, "")
  for (let n = 1; ; n++) {
    const counter = ` (${n})`
    const cut = base
      .slice(0, MAX_NAME_LENGTH - counter.length)
      // Half of an emoji is not left behind.
      .replace(/[\uD800-\uDBFF]$/, "")
      .trimEnd()
    if (!taken.includes(cut + counter)) return cut + counter
  }
}
