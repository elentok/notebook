export const MAX_NAME_LENGTH = 60
export const MAX_HABIT_NAME_LENGTH = 20
export const MAX_COVER_BOX_LENGTH = 40

/** A notebook name. A name of only spaces counts as empty. */
export function isValidName(name: string): boolean {
  return name.trim() !== "" && name.length <= MAX_NAME_LENGTH
}

// Chrome's date and month fields also take other years.
export const MIN_MONTH = "1900-01"
export const MAX_MONTH = "2999-12"

/** A month field's value, YYYY-MM. */
export function isAcceptedMonth(text: string): boolean {
  return /^\d{4}-\d\d$/.test(text) && text >= MIN_MONTH && text <= MAX_MONTH
}

/** A date field's value, YYYY-MM-DD. */
export function isAcceptedDate(text: string): boolean {
  return /^\d{4}-\d\d-\d\d$/.test(text) && isAcceptedMonth(text.slice(0, 7))
}

/** A graph scale: null when empty, undefined when refused. */
export function readScale(text: string): number | null | undefined {
  if (text === "") return null
  const scale = Number(text)
  return /^\d+$/.test(text) && scale >= 1 && scale <= 999 ? scale : undefined
}
