import { Button, Dialog, Field, Flex, Input, Text } from "@chakra-ui/react"
import { useState } from "react"
import {
  isAcceptedDate,
  isAcceptedMonth,
  isInOrder,
  MAX_HABIT_NAME_LENGTH,
  readScale,
} from "../notebook/limits"
import type { FirstDay, GraphHabit, PageEntry } from "../notebook/types"
import { weekName, weekStart } from "../notebook/week"
import { DialogForm, PickerField } from "./DialogForm"
import { Modal } from "./Modal"

type Editable = Exclude<PageEntry, { kind: "lined" }>

type Props = {
  entry: Editable
  /** The entry's first and last page numbers, for the title. */
  first: number
  last: number
  firstDay: FirstDay
  onEdit: (entry: PageEntry) => void
}

/** The row's "Edit" button, which gets the focus back, and its dialog. */
export function EditDialog(props: Props) {
  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="xs" height="auto" padding="2px 8px" fontWeight="normal">
          Edit
        </Button>
      </Dialog.Trigger>
      {/* A graph row has two number fields, so it needs more room. */}
      <Modal width={props.entry.kind === "graph" ? "550px" : undefined}>
        <Dialog.Context>
          {(dialog) => {
            const onEdit = (entry: PageEntry) => {
              props.onEdit(entry)
              dialog.setOpen(false)
            }
            return props.entry.kind === "week" ? (
              <WeekForm {...props} entry={props.entry} onEdit={onEdit} />
            ) : (
              <HabitsForm {...props} entry={props.entry} onEdit={onEdit} />
            )
          }}
        </Dialog.Context>
      </Modal>
    </Dialog.Root>
  )
}

type WeekProps = Props & { entry: Extract<PageEntry, { kind: "week" }> }

function WeekForm({ entry, first, last, firstDay, onEdit }: WeekProps) {
  const [date, setDate] = useState(entry.start)
  const start = isAcceptedDate(date) ? weekStart(date, firstDay) : null

  return (
    <DialogForm
      title={`Week, pages ${first} and ${last}`}
      action="Done"
      onSubmit={start ? () => onEdit({ ...entry, start }) : null}
    >
      <PickerField label="Any day in the week" type="date" value={date} onChange={setDate} />
      {start && (
        <Text fontSize="12px" color="fg.muted">
          {weekName(start)}
        </Text>
      )}
    </DialogForm>
  )
}

type HabitsProps = Props & { entry: Extract<PageEntry, { kind: "graph" | "calendar" }> }

/** The fields' text; `lowest` and `scale` stay empty on a calendar. */
type Draft = { name: string; month: string; lowest: string; scale: string }

const isOrdered = ({ lowest, scale }: Draft) => isInOrder(readScale(lowest, 0), readScale(scale))

type ScaleFieldProps = {
  label: string
  min: number
  value: string
  invalid: boolean
  onChange: (value: string) => void
}

/** Takes digits only, and no number out of range. */
function ScaleField({ label, min, value, invalid, onChange }: ScaleFieldProps) {
  return (
    <Field.Root width="80px" flexShrink="0" invalid={invalid}>
      <Field.Label>{label}</Field.Label>
      <Input
        inputMode="numeric"
        value={value}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, "")
          if (readScale(text, min) !== undefined) onChange(text)
        }}
      />
    </Field.Root>
  )
}

function HabitsForm({ entry, first, onEdit }: HabitsProps) {
  const graph = entry.kind === "graph"
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    entry.habits.map((habit) => ({
      name: habit.name,
      month: habit.month,
      lowest: String((habit as Partial<GraphHabit>).lowest ?? ""),
      scale: String((habit as Partial<GraphHabit>).scale ?? ""),
    })),
  )
  const change = (index: number, changes: Partial<Draft>) =>
    setDrafts(drafts.map((draft, i) => (i === index ? { ...draft, ...changes } : draft)))

  const ordered = drafts.every(isOrdered)

  const save = () => {
    const habits = drafts.map(({ name, month, lowest, scale }) => ({
      name: name.trim() === "" ? "" : name,
      month,
      ...(graph && { lowest: readScale(lowest, 0), scale: readScale(scale) }),
    }))
    // One habit for each old one, so the count still fits the kind.
    onEdit({ ...entry, habits } as PageEntry)
  }

  return (
    <DialogForm
      title={`Habit ${graph ? "graphs" : "calendars"}, page ${first}`}
      action="Done"
      onSubmit={ordered && drafts.every((draft) => isAcceptedMonth(draft.month)) ? save : null}
    >
      {drafts.map((draft, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the places are fixed
        <Flex key={index} gap="8px" align="flex-end">
          <Field.Root flex="1" minWidth="0">
            <Field.Label>Habit {index + 1}</Field.Label>
            <Input
              value={draft.name}
              maxLength={MAX_HABIT_NAME_LENGTH}
              onChange={(event) => change(index, { name: event.target.value })}
            />
          </Field.Root>
          {/* Narrower, and Chrome's month field cuts off the year. */}
          <Flex width="170px" flexShrink="0">
            <PickerField
              label="Month"
              type="month"
              value={draft.month}
              onChange={(month) => change(index, { month })}
            />
          </Flex>
          {graph && (
            <>
              <ScaleField
                label="Lowest"
                min={0}
                value={draft.lowest}
                invalid={!isOrdered(draft)}
                onChange={(lowest) => change(index, { lowest })}
              />
              <ScaleField
                label="Highest"
                min={1}
                value={draft.scale}
                invalid={!isOrdered(draft)}
                onChange={(scale) => change(index, { scale })}
              />
            </>
          )}
        </Flex>
      ))}
      <Text fontSize="12px" color="fg.muted">
        Leave a name{graph && ", or both Lowest and Highest,"} empty to write it by hand.
      </Text>
      {!ordered && (
        <Text role="alert" fontSize="12px" color="fg.error">
          Lowest must be lower than Highest
        </Text>
      )}
    </DialogForm>
  )
}
