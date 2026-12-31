import { Box, Button, Dialog, Field, Input, Text } from "@chakra-ui/react"
import { type ReactNode, useState } from "react"
import { habitPage } from "../notebook/habits"
import { isAcceptedDate, isAcceptedMonth } from "../notebook/limits"
import { MAX_ADDED_PAGES } from "../notebook/pages"
import type { FirstDay, PageEntry } from "../notebook/types"
import { addDays, weekName, weekStart } from "../notebook/week"
import { DialogForm, PickerField } from "./DialogForm"
import { Modal } from "./Modal"

/** Adds the entries, or adds nothing and returns the page count that is over the limit. */
export type AddPages = (entries: PageEntry[]) => number | null

export function AddLinedDialog({ onAdd }: { onAdd: AddPages }) {
  return (
    <AddDialog button="+ Lined pages">
      {(close) => <LinedForm onAdd={onAdd} onDone={close} />}
    </AddDialog>
  )
}

export function AddWeeksDialog({ firstDay, onAdd }: { firstDay: FirstDay; onAdd: AddPages }) {
  return (
    <AddDialog button="+ Weeks">
      {(close) => <WeeksForm firstDay={firstDay} onAdd={onAdd} onDone={close} />}
    </AddDialog>
  )
}

export function AddHabitsDialog({ kind, onAdd }: { kind: "graph" | "calendar"; onAdd: AddPages }) {
  return (
    <AddDialog button={kind === "graph" ? "+ Habit graphs" : "+ Habit calendars"}>
      {(close) => <HabitsForm kind={kind} onAdd={onAdd} onDone={close} />}
    </AddDialog>
  )
}

function HabitsForm({ kind, ...props }: FormProps & { kind: "graph" | "calendar" }) {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  return (
    <AddForm
      {...props}
      title={kind === "graph" ? "Add habit graphs" : "Add habit calendars"}
      entries={isAcceptedMonth(month) ? () => [habitPage(kind, month)] : null}
    >
      <PickerField label="Month" type="month" value={month} onChange={setMonth} />
      <Text fontSize="12px" color="#71717a">
        {kind === "graph" ? "One page with 3 graphs." : "One page with 6 calendars."}
      </Text>
    </AddForm>
  )
}

/** The button that opens the dialog gets the focus back. */
function AddDialog(props: { button: string; children: (close: () => void) => ReactNode }) {
  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Dialog.Trigger asChild>
        <Button variant="outline" size="sm">
          {props.button}
        </Button>
      </Dialog.Trigger>
      <Modal>
        <Dialog.Context>{(dialog) => props.children(() => dialog.setOpen(false))}</Dialog.Context>
      </Modal>
    </Dialog.Root>
  )
}

type FormProps = { onAdd: AddPages; onDone: () => void }

function LinedForm(props: FormProps) {
  const [count, setCount] = useState("1")
  return (
    <AddForm
      {...props}
      title="Add lined pages"
      entries={
        Number(count) > 0
          ? () =>
              Array.from({ length: Number(count) }, () => ({
                id: crypto.randomUUID(),
                kind: "lined",
              }))
          : null
      }
    >
      <CountField label="How many" value={count} onChange={setCount} />
    </AddForm>
  )
}

function WeeksForm({ firstDay, ...props }: FormProps & { firstDay: FirstDay }) {
  const [date, setDate] = useState(today)
  const [count, setCount] = useState("4")
  const weeks = Number(count)
  const start = isAcceptedDate(date) ? weekStart(date, firstDay) : null

  return (
    <AddForm
      {...props}
      title="Add weeks"
      entries={
        start && weeks > 0
          ? () =>
              Array.from({ length: weeks }, (_, index) => ({
                id: crypto.randomUUID(),
                kind: "week",
                start: addDays(start, 7 * index),
              }))
          : null
      }
    >
      <PickerField
        label="First week: pick any day in it"
        type="date"
        value={date}
        onChange={setDate}
      />
      <CountField label="Number of weeks" value={count} onChange={setCount} />
      {start && weeks > 0 && (
        <Text fontSize="12px" color="#71717a">
          {weekName(start, weeks)}
        </Text>
      )}
    </AddForm>
  )
}

/** The local date as YYYY-MM-DD. */
function today() {
  const now = new Date()
  const two = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

function CountField(props: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field.Root required invalid={!(Number(props.value) > 0)}>
      <Field.Label>
        {props.label}
        <Field.RequiredIndicator />
      </Field.Label>
      <Input
        inputMode="numeric"
        maxLength={3}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value.replace(/\D/g, ""))}
      />
    </Field.Root>
  )
}

type AddFormProps = FormProps & {
  title: string
  /** Null while a field is empty, which turns "Add" off. */
  entries: (() => PageEntry[]) | null
  children: ReactNode
}

function AddForm({ title, entries, onAdd, onDone, children }: AddFormProps) {
  const [over, setOver] = useState<number | null>(null)

  const submit = entries
    ? () => {
        const count = onAdd(entries())
        setOver(count)
        if (count === null) onDone()
      }
    : null

  return (
    // A change in any field makes the message stale.
    <DialogForm title={title} action="Add" onSubmit={submit} onChange={() => setOver(null)}>
      {children}
      {over !== null && (
        <Box
          role="alert"
          background="#fee2e2"
          borderBottomWidth="1px"
          borderColor="#ef4444"
          padding="10px 16px"
        >
          Nothing was added. A notebook holds at most {MAX_ADDED_PAGES} pages, and this would make{" "}
          {over}.
        </Box>
      )}
    </DialogForm>
  )
}
