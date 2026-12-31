import { Box, Button, Flex } from "@chakra-ui/react"
import { useEffect, useId, useRef, useState } from "react"
import { storedPicture } from "../cover/picture"
import type { Notebook } from "../notebook/types"
import { readPicture } from "../storage/db"
import { ConfirmDialog } from "./ConfirmDialog"
import { CoverFields } from "./CoverFields"
import { CoverPreview } from "./CoverPreview"

type Props = {
  notebook: Notebook
  /** The picture on screen, which a failed save leaves unlike the stored one; undefined until read. */
  picture: Blob | null | undefined
  onChange: (notebook: Notebook, picture?: Blob | null) => void
}

/** What the "Cover" tab shows. */
export function CoverPanel({ notebook, picture: shown, onChange }: Props) {
  const hasPicture = Boolean(shown)
  const [refused, setRefused] = useState(false)
  /** The checked new picture, while the Person is asked about replacing the old one. */
  const [replacement, setReplacement] = useState<Blob | null>(null)
  const [removing, setRemoving] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const chooseId = useId()

  // A picture takes a while to check, and both can change meanwhile.
  const latest = useRef(notebook)
  latest.current = notebook
  const latestShown = useRef(shown)
  latestShown.current = shown
  /** Counts the picks; -1 once the panel is gone. Only the last pick takes effect. */
  const picks = useRef(0)

  useEffect(() => {
    picks.current = 0
    return () => {
      picks.current = -1
    }
  }, [])

  const store = (picture: Blob | null) => {
    const { cover } = latest.current
    // A new picture starts centred and unzoomed.
    const next = picture ? { ...cover, x: 0, y: 0, zoom: 1 } : cover
    onChange({ ...latest.current, cover: next }, picture)
  }

  const pick = async (file: File) => {
    const number = ++picks.current
    setRefused(false)
    const picture = await storedPicture(file)
    let old: Blob | null | undefined = latestShown.current
    if (picture && old === undefined) old = await readPicture(notebook.id)
    if (number !== picks.current) return
    if (!picture) setRefused(true)
    else if (old) setReplacement(picture)
    else store(picture)
  }

  return (
    <>
      {refused && (
        <Box
          role="alert"
          data-mock-part="message"
          background="#fee2e2"
          border="1px solid #ef4444"
          borderRadius="6px"
          padding="10px 16px"
        >
          This file was not added. Choose a JPEG, PNG or WebP picture of up to 30 MB.
        </Box>
      )}
      <CoverPreview notebook={notebook} blob={shown ?? null} />
      <Box data-mock-part="cover-controls" width="600px" maxWidth="100%" flexShrink="0">
        <Flex gap="8px">
          <Button
            id={chooseId}
            ref={chooseButton}
            variant="outline"
            onClick={() => input.current?.click()}
          >
            Choose picture…
          </Button>
          <Button
            ref={removeButton}
            variant="outline"
            disabled={!hasPicture}
            aria-describedby={hasPicture ? undefined : chooseId}
            onClick={() => setRemoving(true)}
          >
            Remove picture
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              // Emptied, so that picking the same file again is a change too.
              event.target.value = ""
              if (file) void pick(file)
            }}
          />
        </Flex>
        <CoverFields
          cover={notebook.cover}
          onChange={(cover) => onChange({ ...notebook, cover })}
          chooseId={chooseId}
          hasPicture={hasPicture}
        />
      </Box>
      <ConfirmDialog
        title="Remove the cover picture?"
        text="The cover will be white until you choose a picture again."
        action="Remove"
        open={removing}
        onOpenChange={({ open }) => setRemoving(open)}
        // After "Remove" its button is off and cannot take the focus.
        finalFocusEl={() =>
          removeButton.current?.disabled ? chooseButton.current : removeButton.current
        }
        onConfirm={() => {
          setRemoving(false)
          store(null)
        }}
      />
      <ConfirmDialog
        title="Replace the cover picture?"
        text="The old picture is removed from this notebook."
        action="Replace"
        open={replacement !== null}
        onOpenChange={({ open }) => {
          if (!open) setReplacement(null)
        }}
        finalFocusEl={() => chooseButton.current}
        onConfirm={() => {
          setReplacement(null)
          store(replacement)
        }}
      />
    </>
  )
}
