import { Button, Flex, Spacer, Text } from "@chakra-ui/react"
import { type ReactNode, useId, useState } from "react"
import { changeFirstDay, countsText } from "../notebook/pages"
import type { Notebook, Size } from "../notebook/types"
import { pictureOf } from "../storage/db"
import { Choice, DAY_ITEMS, SIZE_ITEMS } from "./Choice"
import { Reloads } from "./Modal"
import { PageList } from "./PageList"
import { Preview } from "./Preview"
import { PrintDialog } from "./PrintDialog"
import { RenameDialog } from "./RenameDialog"
import { saveToFile } from "./saveToFile"
import { ScreenHeading, TopBar } from "./TopBar"

type Props = {
  notebook: Notebook
  /** Shown under the top bar. */
  alerts: ReactNode
  /** Counts the times another tab's change replaced `notebook`. */
  reloads: number
  onChange: (notebook: Notebook, picture?: Blob | null) => void
  onBack: () => void
}

export function Editor({ notebook, alerts, reloads, onChange, onBack }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [turned, setTurned] = useState<number | null>(null)
  const countsId = useId()
  const empty = notebook.pages.length === 0
  const picture = pictureOf(notebook.id)

  // A selection, also of the row that is selected already, moves the preview to it.
  const select = (id: string | null) => {
    setSelectedId(id)
    setTurned(null)
  }

  return (
    <Reloads.Provider value={reloads}>
      {/* The list scrolls inside this height; a smaller window than the minimum scrolls itself. */}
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
          <Button
            variant="outline"
            padding="2px 8px"
            height="auto"
            fontWeight="normal"
            data-mock-part="save-button"
            onClick={() => void saveToFile(notebook)}
          >
            Save to file
          </Button>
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
          <Text id={countsId} textStyle="xs" color="fg.muted" whiteSpace="nowrap">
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
        {alerts}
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
            onChange={onChange}
            selectedId={selectedId}
            turned={turned}
            onTurn={setTurned}
          />
        </Flex>
      </Flex>
    </Reloads.Provider>
  )
}
