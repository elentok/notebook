import { Field, Input } from "@chakra-ui/react"
import { isValidName, MAX_NAME_LENGTH } from "../notebook/limits"

/** The notebook name in a dialog. */
export function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field.Root required invalid={!isValidName(value)}>
      <Field.Label>
        Name
        <Field.RequiredIndicator />
      </Field.Label>
      <Input
        value={value}
        maxLength={MAX_NAME_LENGTH}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field.Root>
  )
}
