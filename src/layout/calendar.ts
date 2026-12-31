import type { CalendarHabit, FirstDay, Size } from "../notebook/types"
import { readMonth, shortMonth, weekStart } from "../notebook/week"
import { blockTops, heading, words } from "./habit"
import { MARGIN, type Shape } from "./shapes"

// `firstWeek` is the baseline of the first week row, from the top of the block.
const LOOK: Record<
  Size,
  { rowHeight: number; firstWeek: number; letters: number; nameLine: number }
> = {
  a6: { rowHeight: 5, firstWeek: 9.9, letters: 2, nameLine: 31 },
  a7: { rowHeight: 4, firstWeek: 9.4, letters: 1, nameLine: 15.5 },
  "field-notes": { rowHeight: 5, firstWeek: 9.9, letters: 2, nameLine: 23 },
  passport: { rowHeight: 5, firstWeek: 9.9, letters: 2, nameLine: 21 },
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
const GAP = 5

function block(
  size: Size,
  firstDay: FirstDay,
  habit: CalendarHabit,
  box: { x: number; y: number; width: number },
): Shape[] {
  const { rowHeight, firstWeek, letters, nameLine } = LOOK[size]
  const month = readMonth(habit.month)
  const column = box.width / 7
  const centre = (at: number) => box.x + (at + 0.5) * column
  const start = firstDay === "monday" ? 1 : 0

  const shapes = heading(habit.name, `${shortMonth(month.name)} ${month.year}`, {
    left: box.x,
    right: box.x + box.width,
    baseline: box.y + 3,
    nameSize: 3,
    monthSize: 2.3,
    line: { y: box.y + 3.4, length: nameLine },
  })

  for (let i = 0; i < 7; i++) {
    const weekday = WEEKDAYS[(start + i) % 7].slice(0, letters)
    shapes.push(words(weekday, centre(i), box.y + 6, 1.9, 0.5, { color: "#6f6f6f" }))
  }

  // The number of columns before the 1st.
  const first = `${habit.month}-01`
  const blank = (Date.parse(first) - Date.parse(weekStart(first, firstDay))) / 86_400_000
  for (let day = 1; day <= month.days; day++) {
    const place = blank + day - 1
    const y = box.y + firstWeek + Math.floor(place / 7) * rowHeight
    shapes.push(words(String(day), centre(place % 7), y, 2.5, 0.5))
  }
  return shapes
}

/** Six habit calendars, two beside each other in three rows. */
export function calendarShapes(
  width: number,
  height: number,
  size: Size,
  firstDay: FirstDay,
  habits: CalendarHabit[],
): Shape[] {
  const blockWidth = (width - 2 * MARGIN - GAP) / 2
  const tops = blockTops(height, 10 + 5 * LOOK[size].rowHeight)
  return habits.flatMap((habit, i) => {
    const x = MARGIN + (i % 2) * (blockWidth + GAP)
    return block(size, firstDay, habit, { x, y: tops[Math.floor(i / 2)], width: blockWidth })
  })
}
