import { Box, Button, Dialog, Flex, List, Text } from "@chakra-ui/react"
import { type ReactElement, useCallback, useEffect, useId, useState } from "react"
import { toPicture } from "../cover/picture"
import { FONTS } from "../layout/font"
import type { Notebook } from "../notebook/types"
import { makeCoverPdf, makePagesPdf } from "../pdf/pdf"
import { Modal } from "./Modal"

const FAILED = "The PDF could not be made. Try again."

const STEPS = [
  "Print the pages on A4: two-sided, flip on the long edge.",
  "Print the cover on thick A4: one side.",
  "Cut along the short grey marks.",
  "Fold each strip, with its small number on the outside.",
  "Put the strips inside each other in number order. Number 1 is on the outside.",
  "Wrap the cover around them.",
  "Staple twice on the fold, from the outside, at the two marks.",
  "If you like, trim the open edge so the inner pages do not stick out.",
]

type Props = {
  notebook: Notebook
  /** Undefined until it is read. */
  picture: Blob | null | undefined
  /** The button that opens the dialog, and gets the focus back. */
  children: ReactElement
}

/** The "Print" button's dialog: the two PDFs and how to print and bind them. */
export function PrintDialog({ notebook, picture, children }: Props) {
  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Modal width="760px">
        <Dialog.Header padding="20px 24px 8px">
          <Dialog.Title fontSize="18px">Print “{notebook.name}”</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body padding="0 24px">
          <Files notebook={notebook} picture={picture} />
        </Dialog.Body>
        <Dialog.Footer padding="18px 24px 20px">
          <Dialog.ActionTrigger asChild>
            <Button variant="outline">Close</Button>
          </Dialog.ActionTrigger>
        </Dialog.Footer>
      </Modal>
    </Dialog.Root>
  )
}

/** Mounted with the dialog, so opening it makes both files. */
function Files({ notebook, picture }: Pick<Props, "notebook" | "picture">) {
  const messageId = useId()
  const pages = usePdf(
    "pages",
    useCallback(() => makePagesPdf(notebook, FONTS), [notebook]),
  )
  const cover = usePdf(
    "cover",
    useCallback(
      // Waits for the picture: the cover must not be made without it.
      () => (picture === undefined ? null : makeCover(notebook, picture)),
      [notebook, picture],
    ),
  )
  const link = (label: string, url: PdfUrl) => (
    <PdfLink url={url} describedBy={url === "failed" ? messageId : undefined}>
      {label}
    </PdfLink>
  )

  return (
    <>
      {(pages === "failed" || cover === "failed") && (
        <Box
          id={messageId}
          role="alert"
          data-mock-part="message"
          background="#fee2e2"
          border="1px solid #ef4444"
          borderRadius="6px"
          padding="10px 16px"
          marginBottom="12px"
        >
          {FAILED}
        </Box>
      )}
      <Flex gap="24px">
        <Box data-mock-part="print-files" flex="1">
          <Text fontWeight="bold">1. Print each file from Mac Preview</Text>
          <Flex gap="8px" marginY="14px">
            {link("Open pages PDF", pages)}
            {link("Open cover PDF", cover)}
          </Flex>
          <Box
            background="#fef9c3"
            border="1px solid #eab308"
            borderRadius="6px"
            padding="10px 16px"
          >
            <Text fontWeight="bold">Set the scale to 100%.</Text>
            <Text>In Chrome, download the file and open it in Preview.</Text>
            <Text>In Preview, press ⌘P and set Scale to 100%.</Text>
          </Box>
          <Box marginTop="14px">
            <Text>
              <b>Pages:</b> A4, two-sided, flip on long edge.
            </Text>
            <Text>
              <b>Cover:</b> thick A4, one side.
            </Text>
          </Box>
        </Box>
        <Box data-mock-part="steps" flex="1">
          <Text fontWeight="bold">2. Cut, fold and staple</Text>
          <List.Root as="ol" marginTop="14px" paddingStart="20px" gap="6px">
            {STEPS.map((step) => (
              <List.Item key={step}>{step}</List.Item>
            ))}
          </List.Root>
        </Box>
      </Flex>
    </>
  )
}

function PdfLink(props: { url: PdfUrl; describedBy?: string; children: string }) {
  const ready = props.url !== null && props.url !== "failed"
  return (
    <Button asChild borderRadius="6px" padding="6px 12px" opacity={ready ? 1 : 0.4}>
      <a
        href={ready ? (props.url as string) : undefined}
        // Without an href it is no link to a screen reader.
        role={ready ? undefined : "link"}
        aria-disabled={ready ? undefined : true}
        aria-describedby={props.describedBy}
        target="_blank"
        rel="noopener"
      >
        {props.children}
      </a>
    </Button>
  )
}

async function makeCover(notebook: Notebook, blob: Blob | null): Promise<Uint8Array> {
  if (!blob) return makeCoverPdf(notebook, null, FONTS)
  const picture = await toPicture(blob)
  try {
    return await makeCoverPdf(notebook, picture, FONTS)
  } finally {
    URL.revokeObjectURL(picture.src)
  }
}

/** Null while the file is being made. */
type PdfUrl = string | null

// Outside the components: an open PDF tab must still reload after "Close", so a
// URL is revoked only when a new file of its kind replaces it.
const latest: { pages?: string; cover?: string } = {}

/** Makes a file and gives its URL, or "failed". `make` gives null when it cannot start yet. */
function usePdf(kind: keyof typeof latest, make: () => Promise<Uint8Array> | null): PdfUrl {
  const [url, setUrl] = useState<PdfUrl>(null)
  useEffect(() => {
    let stale = false
    setUrl(null)
    make()
      ?.then((bytes) => {
        if (stale) return
        const file = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" })
        const next = URL.createObjectURL(file)
        const old = latest[kind]
        if (old) URL.revokeObjectURL(old)
        latest[kind] = next
        setUrl(next)
      })
      .catch((error) => {
        console.error(error)
        if (!stale) setUrl("failed")
      })
    return () => {
      stale = true
    }
  }, [kind, make])
  return url
}
