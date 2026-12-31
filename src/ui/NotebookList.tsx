import { Box, Button, Dialog, Flex, Spacer, Text } from "@chakra-ui/react"
import { useEffect, useRef, useState } from "react"
import { isValidName } from "../notebook/limits"
import { countsText } from "../notebook/pages"
import type { FirstDay, Notebook, Size } from "../notebook/types"
import { Choice, DAY_ITEMS, SIZE_ITEMS } from "./Choice"
import { DeleteDialog } from "./DeleteDialog"
import { DialogForm } from "./DialogForm"
import { Modal } from "./Modal"
import { NameField } from "./NameField"
import { RenameDialog } from "./RenameDialog"
import { ScreenHeading, TopBar } from "./TopBar"

type NewNotebook = { name: string; size: Size; firstDay: FirstDay }

type Props = {
  /** null while the database is read */
  notebooks: Notebook[] | null
  takeFocus: boolean
  onCreate: (input: NewNotebook) => void
  onOpen: (id: string) => void
  onChange: (notebook: Notebook) => void
  onDelete: (id: string) => void
}

export function NotebookList(props: Props) {
  const { notebooks, takeFocus, onCreate, onOpen, onChange, onDelete } = props
  const empty = notebooks?.length === 0
  const newButtonRef = useRef<HTMLButtonElement>(null)
  // The delete dialog leaves with its card, so it has no button to give the focus back to.
  const deleted = useRef(false)
  useEffect(() => {
    if (notebooks && deleted.current) {
      deleted.current = false
      newButtonRef.current?.focus()
    }
  }, [notebooks])
  const newButton = (
    <Dialog.Trigger asChild>
      <Button ref={newButtonRef}>+ New notebook</Button>
    </Dialog.Trigger>
  )

  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Flex direction="column" minHeight="100vh">
        <TopBar>
          <ScreenHeading takeFocus={takeFocus}>Notebooks</ScreenHeading>
          <Spacer />
          {notebooks && !empty && newButton}
        </TopBar>
        {empty && (
          <Flex direction="column" align="center" gap="3" margin="auto" color="#52525b">
            <Text fontWeight="bold">No notebooks yet</Text>
            <Text>A notebook is kept in this browser.</Text>
            {newButton}
          </Flex>
        )}
        {notebooks && !empty && (
          <Box as="ul" listStyleType="none" width="100%" maxWidth="760px" mx="auto" padding="20px">
            {notebooks.map((notebook) => (
              <Flex
                as="li"
                key={notebook.id}
                align="center"
                gap="12px"
                borderWidth="1px"
                borderColor="#e4e4e7"
                borderRadius="8px"
                padding="12px 14px"
                marginBottom="8px"
              >
                <Box flex="1" minWidth="0">
                  <Text fontWeight="bold" truncate>
                    {notebook.name}
                  </Text>
                  <Text fontSize="12px" color="#71717a">
                    {countsText(notebook).card}
                  </Text>
                </Box>
                <Button variant="outline" onClick={() => onOpen(notebook.id)}>
                  Open
                </Button>
                <RenameDialog
                  name={notebook.name}
                  onRename={(name) => onChange({ ...notebook, name })}
                >
                  <Button variant="outline">Rename</Button>
                </RenameDialog>
                <DeleteDialog
                  name={notebook.name}
                  onDelete={() => {
                    deleted.current = true
                    onDelete(notebook.id)
                  }}
                >
                  <Button variant="outline">Delete</Button>
                </DeleteDialog>
              </Flex>
            ))}
          </Box>
        )}
      </Flex>
      <Modal>
        <NewNotebookForm onCreate={onCreate} />
      </Modal>
    </Dialog.Root>
  )
}

function NewNotebookForm({ onCreate }: { onCreate: Props["onCreate"] }) {
  const [name, setName] = useState("New notebook")
  const [size, setSize] = useState<Size>("a6")
  const [firstDay, setFirstDay] = useState<FirstDay>("sunday")
  const valid = isValidName(name)

  return (
    <DialogForm
      title="New notebook"
      action="Create"
      onSubmit={valid ? () => onCreate({ name, size, firstDay }) : null}
    >
      <NameField value={name} onChange={setName} />
      <Choice label="Size" items={SIZE_ITEMS} value={size} onChange={setSize} />
      <Choice label="Week starts on" items={DAY_ITEMS} value={firstDay} onChange={setFirstDay} />
    </DialogForm>
  )
}
