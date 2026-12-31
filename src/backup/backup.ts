import { isNotebook, isObject } from "../notebook/check"
import {
  isAcceptedDate,
  isAcceptedMonth,
  isInOrder,
  isValidName,
  MAX_COVER_BOX_LENGTH,
  MAX_COVER_SHIFT,
  MAX_FILE_BYTES,
  MAX_HABIT_NAME_LENGTH,
  MAX_PICTURE_SIDE,
  MAX_ZOOM,
  MIN_ZOOM,
  readScale,
} from "../notebook/limits"
import { addedPageCount, MAX_ADDED_PAGES } from "../notebook/pages"
import type { GraphHabit, Notebook, PageEntry } from "../notebook/types"

const FORMAT_VERSION = 1
const SCHEMA_VERSION: Notebook["schemaVersion"] = 1

export type Backup = { notebook: Notebook; picture: Blob | null }

export type Refusal = { refused: "not-a-notebook" | "newer" | "over-limit" | "too-big" }

export function backupFileName(name: string): string {
  return `${name.replace(/[/\\:*?"<>|]/g, "-")}.notebook`
}

/** JSON, with the picture's JPEG bytes as base64. */
export async function writeBackup(notebook: Notebook, picture: Blob | null): Promise<Blob> {
  const file = {
    formatVersion: FORMAT_VERSION,
    notebook,
    picture: picture && toBase64(new Uint8Array(await picture.arrayBuffer())),
  }
  return new Blob([JSON.stringify(file)], { type: "application/octet-stream" })
}

export async function readBackup(file: Blob): Promise<Backup | Refusal> {
  // Before the content is read, which a huge file would make slow.
  if (file.size > MAX_FILE_BYTES) return { refused: "too-big" }
  const refusal: Refusal = { refused: "not-a-notebook" }
  try {
    const data: unknown = JSON.parse(await file.text())
    if (!isObject(data)) return refusal
    // Before the shape: a newer version may have another one.
    const { formatVersion, notebook, picture } = data
    const schemaVersion = isObject(notebook) ? notebook.schemaVersion : undefined
    if (isHigher(formatVersion, FORMAT_VERSION) || isHigher(schemaVersion, SCHEMA_VERSION)) {
      return { refused: "newer" }
    }
    if (formatVersion !== FORMAT_VERSION || !isNotebook(notebook)) return refusal

    let blob: Blob | null = null
    let side = 0
    if (picture !== null) {
      if (typeof picture !== "string") return refusal
      blob = new Blob([fromBase64(picture)], { type: "image/jpeg" })
      // Rejects when the bytes are no picture.
      const bitmap = await createImageBitmap(blob)
      // Read before closing, which zeroes them.
      side = Math.max(bitmap.width, bitmap.height)
      bitmap.close()
    }
    if (side > MAX_PICTURE_SIDE || !isWithinLimits(notebook)) return { refused: "over-limit" }
    return { notebook, picture: blob }
  } catch {
    return refusal
  }
}

function isHigher(version: unknown, known: number) {
  return typeof version === "number" && version > known
}

/** Whether the editor could have made the notebook. */
function isWithinLimits(notebook: Notebook) {
  const { name, pages, cover } = notebook
  return (
    addedPageCount(notebook) <= MAX_ADDED_PAGES &&
    isValidName(name) &&
    pages.every(isPageWithinLimits) &&
    [cover.name, cover.date].every((text) => text.length <= MAX_COVER_BOX_LENGTH) &&
    [cover.x, cover.y].every((shift) => Math.abs(shift) <= MAX_COVER_SHIFT) &&
    cover.zoom >= MIN_ZOOM &&
    cover.zoom <= MAX_ZOOM
  )
}

function isPageWithinLimits(page: PageEntry) {
  if (page.kind === "lined") return true
  if (page.kind === "week") return isAcceptedDate(page.start)
  return page.habits.every((habit) => {
    // Both are missing on a calendar.
    const { scale, lowest } = habit as Partial<GraphHabit>
    return (
      habit.name.length <= MAX_HABIT_NAME_LENGTH &&
      isAcceptedMonth(habit.month) &&
      readScale(String(scale ?? "")) !== undefined &&
      readScale(String(lowest ?? ""), 0) !== undefined &&
      isInOrder(lowest, scale)
    )
  })
}

function toBase64(bytes: Uint8Array): string {
  let binary = ""
  // In pieces: a call takes only so many arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

/** Throws on text that is not base64. */
function fromBase64(text: string) {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}
