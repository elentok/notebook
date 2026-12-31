import type { ReactElement } from "react"
import { ConfirmDialog } from "./ConfirmDialog"

type Props = {
  name: string
  onDelete: () => void
  /** The button that opens the dialog, and gets the focus back. */
  children: ReactElement
}

export function DeleteDialog({ name, onDelete, children }: Props) {
  return (
    <ConfirmDialog
      title={`Delete “${name}”?`}
      text="Its pages and cover picture are removed. This cannot be undone."
      action="Delete"
      onConfirm={onDelete}
    >
      {children}
    </ConfirmDialog>
  )
}
