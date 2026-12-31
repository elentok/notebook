import { bookPages, sheetCount } from "../notebook/pages"
import { SIZES } from "../notebook/sizes"
import type { Notebook, Size } from "../notebook/types"
import { layoutCover, OVERRUN, type Picture } from "./cover"
import { layoutPage } from "./page"
import { type Area, type Drawing, moveShapes, type Shape, turnShapes, type Turn } from "./shapes"

export type Side = "front" | "back"

const A4 = { width: 210, height: 297 }

/** No ink is closer than this to an edge of the paper. */
const EDGE = 5

const MARK = 5
const MARK_COLOR = "#555"
const NUMBER_SIZE = 2.5
/** From the fold to where the strip number starts. */
const NUMBER_GAP = 2
/** From the start of the fold mark to the baseline that centres the digits beside it. */
const NUMBER_DOWN = 3.4
/** The same on a turned strip, where the digits stand on the other side of their baseline. */
const NUMBER_ACROSS = MARK - NUMBER_DOWN

/** Every place for a strip on a sheet's front, in filling order. */
function stripPlaces(size: Size): { turned: boolean; places: Area[] } {
  const { width, height, stripsPerSheet } = SIZES[size]
  // Four strips only fit on their sides, in two columns.
  const turned = stripsPerSheet === 4
  const columns = turned ? 2 : 1
  const rows = stripsPerSheet / columns
  const strip = turned ? { width: height, height: 2 * width } : { width: 2 * width, height }
  const left = (A4.width - columns * strip.width) / 2
  const top = (A4.height - rows * strip.height) / 2
  const places = Array.from({ length: stripsPerSheet }, (_, slot) => ({
    x: left + (slot % columns) * strip.width,
    y: top + Math.floor(slot / columns) * strip.height,
    ...strip,
  }))
  return { turned, places }
}

/** A page on a sheet side, with the box it takes after the turn. */
type PlacedPage = Area & { number: number; turn: Turn | null }

/** `count` is the number of book pages and `strip` counts from 0, the outermost. */
function placePages(
  size: Size,
  count: number,
  strip: number,
  place: Area,
  side: Side,
): PlacedPage[] {
  const { turned } = stripPlaces(size)
  const { width, height } = SIZES[size]
  const front = side === "front"
  const [leftPage, rightPage] = front
    ? [count - 2 * strip, 2 * strip + 1]
    : [2 * strip + 2, count - 2 * strip - 1]
  // The flip on the long edge mirrors left and right.
  const x = front ? place.x : A4.width - place.x - place.width
  const { y } = place

  if (!turned) {
    const page = { y, width, height, turn: null }
    return [
      { number: leftPage, x, ...page },
      { number: rightPage, x: x + width, ...page },
    ]
  }
  const turn = front ? "clockwise" : "counterclockwise"
  const page = { x, width: height, height: width, turn } as const
  // Clockwise puts the left page on top, counter-clockwise at the bottom.
  const [leftY, rightY] = front ? [y, y + width] : [y + width, y]
  return [
    { number: leftPage, y: leftY, ...page },
    { number: rightPage, y: rightY, ...page },
  ]
}

function mark(x1: number, y1: number, x2: number, y2: number): Shape {
  return { type: "line", x1, y1, x2, y2, width: 0.2, color: MARK_COLOR }
}

/** A line this close to the edge of the paper, or closer, is not cut. */
function isCut(at: number, length: number): boolean {
  return at >= EDGE && at <= length - EDGE
}

/** Marks on the cut lines, running inward from each corner of each area. */
function cornerMarks(areas: Area[], sheet: { width: number; height: number }): Shape[] {
  /** Where the two marks along the side from `start` to `end` lie, kept off the paper's edge. */
  const ends = (start: number, end: number, length: number) => {
    const inside = (at: number) => Math.min(Math.max(at, EDGE), length - EDGE)
    return [
      [inside(start), inside(start + MARK)] as const,
      [inside(end - MARK), inside(end)] as const,
    ].filter(([from, to]) => to > from)
  }
  const marks = areas.flatMap(({ x, y, width, height }) => [
    ...[x, x + width]
      .filter((at) => isCut(at, sheet.width))
      .flatMap((at) =>
        ends(y, y + height, sheet.height).map(([from, to]) => mark(at, from, at, to)),
      ),
    ...[y, y + height]
      .filter((at) => isCut(at, sheet.height))
      .flatMap((at) => ends(x, x + width, sheet.width).map(([from, to]) => mark(from, at, to, at))),
  ])
  // Strips that touch share marks.
  return [...new Map(marks.map((line) => [JSON.stringify(line), line])).values()]
}

function cutMarks(places: Area[]): Shape[] {
  const lines = (edges: number[], length: number) =>
    [...new Set(edges)].filter((at) => isCut(at, length))
  const xs = lines(
    places.flatMap(({ x, width }) => [x, x + width]),
    A4.width,
  )
  const ys = lines(
    places.flatMap(({ y, height }) => [y, y + height]),
    A4.height,
  )
  return [
    ...xs.flatMap((x) => [
      mark(x, EDGE, x, EDGE + MARK),
      mark(x, A4.height - EDGE - MARK, x, A4.height - EDGE),
    ]),
    ...ys.flatMap((y) => [
      mark(EDGE, y, EDGE + MARK, y),
      mark(A4.width - EDGE - MARK, y, A4.width - EDGE, y),
    ]),
  ]
}

/** The fold marks of one used strip and its number. */
function foldMarks(place: Area, turned: boolean, strip: number): Shape[] {
  const number = {
    type: "text",
    text: `${strip + 1}`,
    size: NUMBER_SIZE,
    bold: false,
    color: MARK_COLOR,
  } as const
  const { x, y, width, height } = place

  if (turned) {
    const fold = y + height / 2
    const first = Math.max(x, EDGE)
    const last = Math.min(x + width, A4.width - EDGE)
    return [
      mark(first, fold, first + MARK, fold),
      mark(last - MARK, fold, last, fold),
      { ...number, x: first + NUMBER_ACROSS, y: fold + NUMBER_GAP, angle: 90 },
    ]
  }
  const fold = x + width / 2
  const first = Math.max(y, EDGE)
  const last = Math.min(y + height, A4.height - EDGE)
  return [
    mark(fold, first, fold, first + MARK),
    mark(fold, last - MARK, fold, last),
    { ...number, x: fold + NUMBER_GAP, y: first + NUMBER_DOWN },
  ]
}

/** The strips that a sheet holds, each with its place on the front. An unused place has none. */
function sheetStrips(size: Size, count: number, sheetIndex: number) {
  const { places } = stripPlaces(size)
  return places
    .map((place, slot) => ({ place, strip: sheetIndex * places.length + slot }))
    .filter(({ strip }) => strip < count / 4)
}

/** Where each page is on one side of a sheet, in strip order. */
export function sheetPages(notebook: Notebook, sheetIndex: number, side: Side): PlacedPage[] {
  const count = bookPages(notebook).length
  return sheetStrips(notebook.size, count, sheetIndex).flatMap(({ place, strip }) =>
    placePages(notebook.size, count, strip, place, side),
  )
}

/** One side of an A4 portrait sheet of pages. `sheetIndex` counts from 0. */
export function layoutSheet(notebook: Notebook, sheetIndex: number, side: Side): Drawing {
  const book = bookPages(notebook)
  const { turned, places } = stripPlaces(notebook.size)
  const front = side === "front"
  const shapes: Shape[] =
    front && sheetIndex < sheetCount(notebook)
      ? [...cutMarks(places), ...cornerMarks(places, A4)]
      : []

  for (const { number, x, y, turn } of sheetPages(notebook, sheetIndex, side)) {
    const page = layoutPage(notebook, book[number - 1]!)
    const upright = turn ? turnShapes(page.shapes, turn, page) : page.shapes
    shapes.push(...moveShapes(upright, x, y))
  }
  if (front) {
    for (const { place, strip } of sheetStrips(notebook.size, book.length, sheetIndex)) {
      shapes.push(...foldMarks(place, turned, strip))
    }
  }
  return { ...A4, shapes }
}

/** How far a cover mark starts and ends from the trim. */
const NEAR = OVERRUN
const FAR = OVERRUN + MARK

/** The one-sided A4 landscape sheet with the cover. */
export function layoutCoverSheet(notebook: Notebook, picture: Picture | null): Drawing {
  const sheet = { width: A4.height, height: A4.width }
  const cover = layoutCover(notebook, picture)
  const left = (sheet.width - cover.width) / 2
  const top = (sheet.height - cover.height) / 2
  const right = left + cover.width
  const bottom = top + cover.height

  const shapes = moveShapes(cover.shapes, left, top)
  // Both trim lines that run down, and the fold between them.
  for (const x of [left, left + cover.width / 2, right]) {
    shapes.push(mark(x, top - FAR, x, top - NEAR), mark(x, bottom + NEAR, x, bottom + FAR))
  }
  for (const y of [top, bottom]) {
    shapes.push(mark(left - FAR, y, left - NEAR, y), mark(right + NEAR, y, right + FAR, y))
  }
  shapes.push(
    ...cornerMarks([{ x: left, y: top, width: cover.width, height: cover.height }], sheet),
  )
  return { ...sheet, shapes }
}
