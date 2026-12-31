export const MAX_NAME_LENGTH = 60
export const MAX_HABIT_NAME_LENGTH = 20
export const MAX_COVER_BOX_LENGTH = 40

/** The cover picture's `x` and `y` go this far to each side of 0, the centre. */
export const MAX_COVER_SHIFT = 1
export const MIN_ZOOM = 1
export const MAX_ZOOM = 2.5

/** Of a picked picture or a backup file: 30 MB. */
export const MAX_FILE_BYTES = 30_000_000
/** The long side of a stored picture, in pixels. */
export const MAX_PICTURE_SIDE = 3000

/** A notebook name. A name of only spaces counts as empty. */
export function isValidName(name: string): boolean {
  return name.trim() !== "" && name.length <= MAX_NAME_LENGTH
}

// Chrome's date and month fields also take other years.
export const MIN_MONTH = "1900-01"
export const MAX_MONTH = "2999-12"

/** A month field's value, YYYY-MM. */
export function isAcceptedMonth(text: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text) && text >= MIN_MONTH && text <= MAX_MONTH
}

/** A date field's value, YYYY-MM-DD. */
export function isAcceptedDate(text: string): boolean {
  return /^\d{4}-\d\d-(0[1-9]|[12]\d|3[01])$/.test(text) && isAcceptedMonth(text.slice(0, 7))
}

/** A graph scale value: null when empty, undefined when refused. */
export function readScale(text: string, min = 1): number | null | undefined {
  if (text === "") return null
  const scale = Number(text)
  return /^\d+$/.test(text) && scale >= min && scale <= 999 ? scale : undefined
}

/** Whether a graph's two values can go together. An empty one goes with any. */
export function isInOrder(lowest?: number | null, highest?: number | null): boolean {
  return lowest == null || highest == null || lowest < highest
}
