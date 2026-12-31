import { Button, Dialog } from "@chakra-ui/react"
import type { ReactElement, ReactNode } from "react"
import { Modal } from "./Modal"

type Props = Omit<Dialog.RootProps, "children"> & {
  title: string
  text: ReactNode
  /** The label of the button that goes ahead. */
  action: string
  onConfirm: () => void
  /** The button that opens the dialog, when it is not opened through `open`. */
  children?: ReactElement
}

/** Asks before something is lost. It starts on "Cancel". */
export function ConfirmDialog({ title, text, action, onConfirm, children, ...root }: Props) {
  return (
    <Dialog.Root lazyMount unmountOnExit {...root}>
      {children && <Dialog.Trigger asChild>{children}</Dialog.Trigger>}
      <Modal>
        <Dialog.Header padding="20px 24px 8px">
          <Dialog.Title fontSize="18px">{title}</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body padding="0 24px">{text}</Dialog.Body>
        <Dialog.Footer padding="18px 24px 20px" gap="8px">
          <Dialog.ActionTrigger asChild>
            <Button variant="outline">Cancel</Button>
          </Dialog.ActionTrigger>
          <Button background="#dc2626" color="white" onClick={onConfirm}>
            {action}
          </Button>
        </Dialog.Footer>
      </Modal>
    </Dialog.Root>
  )
}
