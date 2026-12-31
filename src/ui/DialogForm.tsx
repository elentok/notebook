import { Button, Dialog, Field, Input, Stack } from "@chakra-ui/react"
import type { FormEvent, ReactNode } from "react"
import { isAcceptedDate, isAcceptedMonth, MAX_MONTH, MIN_MONTH } from "../notebook/limits"

type Props = {
  title: string
  action: string
  /** Null while a field is empty, which turns the main button off. */
  onSubmit: (() => void) | null
  onChange?: () => void
  children: ReactNode
}

export function DialogForm({ title, action, onSubmit, onChange, children }: Props) {
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit?.()
  }

  return (
    <form onSubmit={submit} onChange={onChange}>
      <Dialog.Header padding="20px 24px 8px">
        <Dialog.Title fontSize="18px">{title}</Dialog.Title>
      </Dialog.Header>
      <Dialog.Body padding="0 24px">
        <Stack gap="3">{children}</Stack>
      </Dialog.Body>
      <Dialog.Footer padding="18px 24px 20px" gap="8px">
        <Dialog.ActionTrigger asChild>
          <Button variant="outline">Cancel</Button>
        </Dialog.ActionTrigger>
        <Button type="submit" disabled={!onSubmit}>
          {action}
        </Button>
      </Dialog.Footer>
    </form>
  )
}

type PickerProps = {
  label: string
  type: "date" | "month"
  value: string
  onChange: (value: string) => void
}

/** Chrome's own date or month field. */
export function PickerField({ label, type, value, onChange }: PickerProps) {
  const [accepted, day] = type === "date" ? [isAcceptedDate, "-01"] : [isAcceptedMonth, ""]
  return (
    <Field.Root required invalid={!accepted(value)}>
      <Field.Label>
        {label}
        <Field.RequiredIndicator />
      </Field.Label>
      <Input
        type={type}
        min={MIN_MONTH + day}
        max={type === "date" ? `${MAX_MONTH}-31` : MAX_MONTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field.Root>
  )
}
