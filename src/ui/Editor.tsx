import { Button, Flex, Spacer, Text } from "@chakra-ui/react"
import { useEffect, useId, useState } from "react"
import { changeFirstDay, countsText } from "../notebook/pages"
import type { Notebook, Size } from "../notebook/types"
import { readPicture } from "../storage/db"
import { Choice, DAY_ITEMS, SIZE_ITEMS } from "./Choice"
import { PageList } from "./PageList"
import { Preview } from "./Preview"
import { PrintDialog } from "./PrintDialog"
import { RenameDialog } from "./RenameDialog"
import { ScreenHeading, TopBar } from "./TopBar"

type Props = {
  notebook: Notebook
  onChange: (notebook: Notebook, picture?: Blob | null) => void
  onBack: () => void
}

export function Editor({ notebook, onChange, onBack }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [turned, setTurned] = useState<number | null>(null)
  const countsId = useId()
  const empty = notebook.pages.length === 0

  // Held here for the cover preview and the PDF, which must have a picture that could not be
  // saved. Undefined until it is read.
  const [picture, setPicture] = useState<Blob | null>()
  useEffect(() => {
    // A picture chosen meanwhile is newer than the stored one.
    readPicture(notebook.id).then((stored) =>
      setPicture((now) => (now === undefined ? (stored ?? null) : now)),
    )
  }, [notebook.id])

  const change = (next: Notebook, changed?: Blob | null) => {
    if (changed !== undefined) setPicture(changed)
    onChange(next, changed)
  }

  // A selection, also of the row that is selected already, moves the preview to it.
  const select = (id: string | null) => {
    setSelectedId(id)
    setTurned(null)
  }

  return (
    // The list scrolls inside this height; a window smaller than the minimum scrolls itself.
    <Flex direction="column" height="100vh" minHeight="480px">
      <TopBar gap="9px">
        <Button variant="ghost" onClick={onBack}>
          ← Notebooks
        </Button>
        <ScreenHeading takeFocus>{notebook.name}</ScreenHeading>
        <RenameDialog name={notebook.name} onRename={(name) => onChange({ ...notebook, name })}>
          <Button variant="ghost" padding="2px 8px" height="auto" fontWeight="normal">
            Rename
          </Button>
        </RenameDialog>
        <Spacer />
        <Choice
          inline
          label="Size"
          items={SIZE_ITEMS}
          value={notebook.size}
          onChange={(size: Size) => onChange({ ...notebook, size })}
        />
        <Choice
          inline
          label="Week starts"
          items={DAY_ITEMS}
          value={notebook.firstDay}
          onChange={(firstDay) => onChange(changeFirstDay(notebook, firstDay))}
        />
        <Text id={countsId} textStyle="xs" color="#71717a" whiteSpace="nowrap">
          {countsText(notebook).header}
        </Text>
        <PrintDialog notebook={notebook} picture={picture}>
          <Button
            data-mock-part="print-button"
            disabled={empty}
            aria-describedby={empty ? countsId : undefined}
          >
            Print
          </Button>
        </PrintDialog>
      </TopBar>
      <Flex flex="1" minHeight="0">
        <PageList
          notebook={notebook}
          onChange={onChange}
          selectedId={selectedId}
          onSelect={select}
        />
        <Preview
          notebook={notebook}
          picture={picture}
          onChange={change}
          selectedId={selectedId}
          turned={turned}
          onTurn={setTurned}
        />
      </Flex>
    </Flex>
  )
}
