import { Box, Button, Dialog, Flex, Link, Spacer, Text } from "@chakra-ui/react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { isValidName } from "../notebook/limits"
import { countsText } from "../notebook/pages"
import type { FirstDay, Notebook, Size } from "../notebook/types"
import type { Entry } from "../storage/db"
import { Choice, DAY_ITEMS, SIZE_ITEMS } from "./Choice"
import { DeleteDialog } from "./DeleteDialog"
import { DialogForm } from "./DialogForm"
import { LoadButton } from "./LoadButton"
import { Modal } from "./Modal"
import { NameField } from "./NameField"
import { RenameDialog } from "./RenameDialog"
import { saveToFile } from "./saveToFile"
import { ScreenHeading, TopBar } from "./TopBar"

type NewNotebook = { name: string; size: Size; firstDay: FirstDay }

type Props = {
  /** Shown under the top bar. */
  alerts: ReactNode
  /** null while the database is read */
  notebooks: Entry[] | null
  takeFocus: boolean
  onCreate: (input: NewNotebook) => void
  onOpen: (id: string) => void
  onChange: (notebook: Notebook) => void
  onDelete: (id: string) => void
  onDuplicate: (notebook: Notebook) => void
  onLoad: (file: File) => void
}

export function NotebookList(props: Props) {
  const { alerts, notebooks, takeFocus, onCreate, onOpen, onChange, onDelete } = props
  const { onDuplicate, onLoad } = props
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
          {notebooks && !empty && (
            <>
              <LoadButton onPick={onLoad} />
              {newButton}
            </>
          )}
        </TopBar>
        {alerts}
        <Text width="100%" maxWidth="760px" mx="auto" padding="16px 20px 0" color="fg.muted">
          Make your own pocket notebook: pick the pages, print them on A4, then cut, fold and
          staple.
        </Text>
        {empty && (
          <Flex direction="column" align="center" gap="3" margin="auto" color="fg.muted">
            <Text fontWeight="bold">No notebooks yet</Text>
            <Text>A notebook is kept in this browser.</Text>
            <Flex gap="1">
              {newButton}
              <LoadButton onPick={onLoad} />
            </Flex>
          </Flex>
        )}
        {notebooks && !empty && (
          <Box
            as="ul"
            data-mock-part="notebook-list"
            listStyleType="none"
            width="100%"
            maxWidth="760px"
            mx="auto"
            padding="20px"
          >
            {notebooks.map((notebook) => (
              <Flex
                as="li"
                key={notebook.id}
                align="center"
                gap="12px"
                borderWidth="1px"
                borderRadius="8px"
                padding="12px 14px"
                marginBottom="8px"
              >
                <Box flex="1" minWidth="0">
                  <Text fontWeight="bold" truncate>
                    {notebook.name}
                  </Text>
                  {"unreadable" in notebook ? (
                    <Text fontSize="12px" color="fg.error">
                      Cannot be opened. It is damaged, or a newer version saved it.
                    </Text>
                  ) : (
                    <Text fontSize="12px" color="fg.muted">
                      {countsText(notebook).card}
                    </Text>
                  )}
                </Box>
                {!("unreadable" in notebook) && (
                  <>
                    <Button variant="outline" onClick={() => onOpen(notebook.id)}>
                      Open
                    </Button>
                    <Button
                      variant="outline"
                      data-mock-part="save-button"
                      onClick={() => void saveToFile(notebook)}
                    >
                      Save to file
                    </Button>
                    <Button variant="outline" onClick={() => onDuplicate(notebook)}>
                      Duplicate
                    </Button>
                    <RenameDialog
                      name={notebook.name}
                      onRename={(name) => onChange({ ...notebook, name })}
                    >
                      <Button variant="outline">Rename</Button>
                    </RenameDialog>
                  </>
                )}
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
        {/* The empty state's auto margins already push this down; a third would move it off centre. */}
        <Box
          as="footer"
          marginTop={empty ? undefined : "auto"}
          padding="16px 20px"
          textAlign="center"
          fontSize="12px"
          color="fg.muted"
        >
          Created by David Elentok ·{" "}
          <Link
            href="https://github.com/elentok/notebook"
            target="_blank"
            rel="noopener noreferrer"
            color="inherit"
            textDecoration="underline"
          >
            GitHub
          </Link>
        </Box>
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
