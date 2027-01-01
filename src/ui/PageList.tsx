import { Box, Button, Flex, Text } from "@chakra-ui/react"
import { type DragEvent, useLayoutEffect, useRef } from "react"
import { monthList } from "../notebook/habits"
import {
  addedPageCount,
  bookPages,
  MAX_ADDED_PAGES,
  moveEntry,
  removeEntry,
} from "../notebook/pages"
import type { Notebook, PageEntry } from "../notebook/types"
import { weekName } from "../notebook/week"
import { AddHabitsDialog, AddLinedDialog, type AddPages, AddWeeksDialog } from "./AddDialogs"
import { EditDialog } from "./EditDialog"

type Props = {
  notebook: Notebook
  onChange: (notebook: Notebook) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
}

type Arrow = "Move up" | "Move down"

/** The control to focus once the changed list is on the screen; null is "+ Lined pages". */
type PendingFocus = { id: string; button: Arrow | "Remove" } | null

/** The editor's left side: the add buttons, which stay in place, over the page list. */
export function PageList({ notebook, onChange, selectedId, onSelect }: Props) {
  const { pages } = notebook
  const selectedIndex = pages.findIndex((entry) => entry.id === selectedId)
  const root = useRef<HTMLDivElement>(null)
  const pendingFocus = useRef<PendingFocus | undefined>(undefined)
  const draggedId = useRef<string | null>(null)

  useLayoutEffect(() => {
    const target = pendingFocus.current
    if (target === undefined) return
    pendingFocus.current = undefined
    // "+ Lined pages" is the first button here.
    if (!target) return root.current?.querySelector("button")?.focus()
    const row = root.current?.querySelector(`[data-entry="${CSS.escape(target.id)}"]`)
    const button = (label: string) =>
      row?.querySelector<HTMLElement>(`[aria-label="${label}"]:not(:disabled)`)
    const other = target.button === "Move up" ? "Move down" : "Move up"
    ;(button(target.button) ?? button(other))?.focus()
  })

  const add: AddPages = (entries) => {
    const at = selectedIndex < 0 ? pages.length : selectedIndex + 1
    const next = { ...notebook, pages: pages.toSpliced(at, 0, ...entries) }
    const count = addedPageCount(next)
    if (count > MAX_ADDED_PAGES) return count
    onChange(next)
    onSelect(entries.at(-1)?.id ?? null)
    return null
  }

  const move = (id: string, index: number) =>
    onChange({ ...notebook, pages: moveEntry(pages, id, index) })

  const moveByArrow = (id: string, index: number, button: Arrow) => {
    pendingFocus.current = { id, button }
    move(id, index)
  }

  const edit = (next: PageEntry) =>
    onChange({ ...notebook, pages: pages.map((each) => (each.id === next.id ? next : each)) })

  const remove = (id: string) => {
    const { pages: rest, neighbour } = removeEntry(pages, id)
    pendingFocus.current = neighbour ? { id: neighbour, button: "Remove" } : null
    onChange({ ...notebook, pages: rest })
    if (id === selectedId) onSelect(neighbour)
  }

  return (
    <Flex
      ref={root}
      direction="column"
      width="440px"
      flexShrink="0"
      padding="12px"
      background="bg.sidebar"
      borderRightWidth="1px"
    >
      <Flex wrap="wrap" gap="6px" marginBottom="10px">
        <Text width="100%" fontSize="12px" color="fg.muted">
          {selectedIndex < 0 ? "Add:" : "Add after the selected page:"}
        </Text>
        <AddLinedDialog onAdd={add} />
        <AddWeeksDialog firstDay={notebook.firstDay} onAdd={add} />
        <AddHabitsDialog kind="graph" onAdd={add} />
        <AddHabitsDialog kind="calendar" onAdd={add} />
      </Flex>
      <Box
        as="ul"
        aria-label="Pages"
        flex="1"
        minHeight="0"
        overflowY="auto"
        listStyleType="none"
        fontSize="14px"
      >
        {rows(notebook).map(({ entry, first, last }) => {
          const index = entry ? pages.indexOf(entry) : -1
          const selected = entry !== null && index === selectedIndex
          return (
            <Flex
              as="li"
              key={entry?.id ?? `filler-${first}`}
              data-entry={entry?.id}
              align="center"
              gap="8px"
              borderWidth="1px"
              borderColor={selected ? "blue.solid" : "border"}
              background={selected ? "blue.subtle" : undefined}
              boxShadow={selected ? "0 0 0 1px {colors.blue.solid}" : undefined}
              borderStyle={entry ? "solid" : "dashed"}
              color={entry ? undefined : "fg.muted"}
              borderRadius="6px"
              padding="5px 8px"
              // The sides leave room for the selected row's shadow inside the scrolling list.
              margin="1px 1px 5px"
              onDragOver={(event: DragEvent) => {
                if (entry && draggedId.current) event.preventDefault()
              }}
              onDrop={(event: DragEvent) => {
                if (!entry || !draggedId.current) return
                event.preventDefault()
                move(draggedId.current, index)
              }}
            >
              <Box width="12px" flexShrink="0">
                {entry && (
                  <Box
                    aria-hidden
                    draggable
                    cursor="grab"
                    color="fg.muted"
                    onDragStart={(event: DragEvent<HTMLElement>) => {
                      draggedId.current = entry.id
                      // Some browsers start no drag without data.
                      event.dataTransfer.setData("text/plain", title(entry))
                      const row = event.currentTarget.closest("li")
                      if (row) event.dataTransfer.setDragImage(row, 12, 12)
                    }}
                    onDragEnd={() => {
                      draggedId.current = null
                    }}
                  >
                    ⠿
                  </Box>
                )}
              </Box>
              <Text width="40px" flexShrink="0" fontSize="12px" color="fg.muted">
                p. {first === last ? first : `${first}–${last}`}
              </Text>
              {entry ? (
                <>
                  <Button
                    variant="plain"
                    flex="1"
                    minWidth="0"
                    height="auto"
                    padding="0"
                    justifyContent="flex-start"
                    fontWeight="normal"
                    fontSize="inherit"
                    aria-pressed={selected}
                    onClick={() => onSelect(entry.id)}
                  >
                    {/* Wraps: a cut title would hide a habit page's months. */}
                    <Text as="span" whiteSpace="normal" textAlign="left">
                      {title(entry)}
                    </Text>
                  </Button>
                  {entry.kind !== "lined" && (
                    <EditDialog
                      entry={entry}
                      first={first}
                      last={last}
                      firstDay={notebook.firstDay}
                      onEdit={edit}
                    />
                  )}
                  <RowButton
                    label="Move up"
                    disabled={index === 0}
                    onClick={() => moveByArrow(entry.id, index - 1, "Move up")}
                  >
                    ↑
                  </RowButton>
                  <RowButton
                    label="Move down"
                    disabled={index === pages.length - 1}
                    onClick={() => moveByArrow(entry.id, index + 1, "Move down")}
                  >
                    ↓
                  </RowButton>
                  <RowButton label="Remove" onClick={() => remove(entry.id)}>
                    ✕
                  </RowButton>
                </>
              ) : (
                <>
                  <Text flex="1" minWidth="0" truncate>
                    {title(entry)}
                  </Text>
                  <Text fontSize="12px" color="fg.muted">
                    added by itself
                  </Text>
                </>
              )}
            </Flex>
          )
        })}
      </Box>
    </Flex>
  )
}

type RowButtonProps = {
  label: Arrow | "Remove"
  disabled?: boolean
  onClick: () => void
  children: string
}

function RowButton({ label, ...props }: RowButtonProps) {
  return (
    <Button
      aria-label={label}
      variant="outline"
      size="xs"
      minWidth="0"
      height="auto"
      padding="2px 8px"
      fontWeight="normal"
      {...props}
    />
  )
}

/** One row for each filler page, and one for each entry, however many pages it takes. */
function rows(notebook: Notebook) {
  const list: { entry: PageEntry | null; first: number; last: number }[] = []
  for (const { number, entry } of bookPages(notebook)) {
    const previous = list.at(-1)
    if (entry && previous?.entry === entry) previous.last = number
    else list.push({ entry, first: number, last: number })
  }
  return list
}

function title(entry: PageEntry | null) {
  if (!entry) return "Filler page"
  if (entry.kind === "week") return `Week ${weekName(entry.start)}`
  if (entry.kind === "lined") return "Lined page"
  const name = entry.kind === "graph" ? "Habit graphs" : "Habit calendars"
  return `${name} · ${monthList(entry.habits)}`
}
