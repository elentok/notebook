import { Dialog, Text } from "@chakra-ui/react"
import { type ReactElement, useState } from "react"
import { isValidName, MAX_NAME_LENGTH } from "../notebook/limits"
import { DialogForm } from "./DialogForm"
import { Modal } from "./Modal"
import { NameField } from "./NameField"

type Props = {
  name: string
  onRename: (name: string) => void
  /** The button that opens the dialog, and gets the focus back. */
  children: ReactElement
}

export function RenameDialog({ name, onRename, children }: Props) {
  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Modal>
        <Dialog.Context>
          {(dialog) => (
            <RenameForm
              initialName={name}
              onRename={(next) => {
                onRename(next)
                dialog.setOpen(false)
              }}
            />
          )}
        </Dialog.Context>
      </Modal>
    </Dialog.Root>
  )
}

function RenameForm(props: { initialName: string; onRename: (name: string) => void }) {
  const [name, setName] = useState(props.initialName)
  const valid = isValidName(name)

  return (
    <DialogForm
      title="Rename notebook"
      action="Save"
      onSubmit={valid ? () => props.onRename(name) : null}
    >
      {/* One child, so the form's gap does not part the hint from its field. */}
      <div>
        <NameField value={name} onChange={setName} />
        <Text fontSize="12px" color="fg.muted" marginTop="1">
          Up to {MAX_NAME_LENGTH} characters.
        </Text>
      </div>
    </DialogForm>
  )
}
