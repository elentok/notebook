import { Dialog, Portal } from "@chakra-ui/react"
import type { ReactNode } from "react"

/** The panel of a `Dialog.Root`, over its backdrop. */
export function Modal({ children, width = "460px" }: { children: ReactNode; width?: string }) {
  return (
    <Portal>
      <Dialog.Backdrop />
      <Dialog.Positioner alignItems="center">
        <Dialog.Content width={width} maxWidth={width} borderRadius="10px">
          {children}
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  )
}
