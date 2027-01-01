import { Button, Clipboard, Dialog, Text, Textarea } from "@chakra-ui/react"
import { Modal } from "./Modal"

/** A prompt to copy into an image AI, which then makes a picture that fits the cover. */
export function CoverPrompt({ prompt }: { prompt: string }) {
  return (
    <Dialog.Root lazyMount unmountOnExit>
      <Dialog.Trigger asChild>
        <Button variant="outline">AI prompt…</Button>
      </Dialog.Trigger>
      <Modal width="560px">
        <Dialog.Header padding="20px 24px 8px">
          <Dialog.Title fontSize="18px">Make a picture with AI</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body padding="0 24px">
          <Text marginBottom="8px">
            Copy this prompt, add your theme at the end, then choose the picture you get.
          </Text>
          <Textarea
            aria-label="AI image prompt"
            readOnly
            rows={14}
            fontSize="12px"
            value={prompt}
          />
        </Dialog.Body>
        <Dialog.Footer padding="18px 24px 20px" gap="8px">
          <Dialog.ActionTrigger asChild>
            <Button variant="outline">Close</Button>
          </Dialog.ActionTrigger>
          <Clipboard.Root value={prompt}>
            {/* Its own name is "Copy to clipboard", unlike the words on the button. */}
            <Clipboard.Trigger asChild aria-label="Copy prompt">
              <Button>
                <Clipboard.Indicator copied="Copied">Copy prompt</Clipboard.Indicator>
              </Button>
            </Clipboard.Trigger>
          </Clipboard.Root>
        </Dialog.Footer>
      </Modal>
    </Dialog.Root>
  )
}
