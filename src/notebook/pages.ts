import { SIZES } from "./sizes"
import type { FirstDay, Notebook, PageEntry } from "./types"
import { addDays } from "./week"

/** `entry` is null on a filler page. */
export type BookPage = { number: number; entry: PageEntry | null }

/** Limits `addedPageCount`, so filler pages do not count. */
export const MAX_ADDED_PAGES = 128

export function bookPages({ pages }: Notebook): BookPage[] {
  const book: BookPage[] = []
  const add = (entry: PageEntry | null) => book.push({ number: book.length + 1, entry })
  for (const entry of pages) {
    if (entry.kind === "week") {
      // A week is two facing pages, so it starts on a left (even) page.
      if (book.length % 2 === 0) add(null)
      add(entry)
    }
    add(entry)
  }
  while (book.length % 4 !== 0) add(null)
  return book
}

export function addedPageCount({ pages }: Notebook): number {
  return pages.reduce((count, entry) => count + (entry.kind === "week" ? 2 : 1), 0)
}

export function sheetCount(notebook: Notebook): number {
  const strips = bookPages(notebook).length / 4
  return Math.ceil(strips / SIZES[notebook.size].stripsPerSheet)
}

export function countsText(notebook: Notebook): { header: string; card: string } {
  const pages = bookPages(notebook).length
  const sheets = sheetCount(notebook)
  const sheetText = `${sheets} ${sheets === 1 ? "sheet" : "sheets"} + cover`
  return {
    header: pages === 0 ? "0 pages" : `${pages} pages · ${sheetText}`,
    card: `${SIZES[notebook.size].label} · ${pages} pages`,
  }
}

/** `index` is the entry's new place among the added entries; filler pages do not count. */
export function moveEntry(pages: PageEntry[], id: string, index: number): PageEntry[] {
  const entry = pages.find((each) => each.id === id)
  if (!entry) return pages
  const rest = pages.filter((each) => each !== entry)
  return [...rest.slice(0, index), entry, ...rest.slice(index)]
}

/** `neighbour` is the id of the next entry, or of the previous one at the end. */
export function removeEntry(
  pages: PageEntry[],
  id: string,
): { pages: PageEntry[]; neighbour: string | null } {
  const index = pages.findIndex((each) => each.id === id)
  if (index < 0) return { pages, neighbour: null }
  const rest = pages.toSpliced(index, 1)
  return { pages: rest, neighbour: (rest[index] ?? rest[index - 1])?.id ?? null }
}

export function changeFirstDay(notebook: Notebook, firstDay: FirstDay): Notebook {
  if (firstDay === notebook.firstDay) return notebook
  // The new week is the one that shares six days with the old one.
  const shift = firstDay === "sunday" ? -1 : 1
  const pages = notebook.pages.map((entry) =>
    entry.kind === "week" ? { ...entry, start: addDays(entry.start, shift) } : entry,
  )
  return { ...notebook, firstDay, pages }
}
