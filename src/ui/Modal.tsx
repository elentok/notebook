import { Dialog, Portal } from "@chakra-ui/react"
import { createContext, type ReactNode, useContext, useEffect, useRef } from "react"

/** Counts the reloads of the notebook behind the dialogs. A dialog closes when it rises. */
export const Reloads = createContext(0)

/** The panel of a `Dialog.Root`, over its backdrop. */
export function Modal({ children, width = "460px" }: { children: ReactNode; width?: string }) {
  return (
    <Dialog.Context>
      {(dialog) => (
        <Portal>
          <CloseOnReload close={() => dialog.open && dialog.setOpen(false)} />
          <Dialog.Backdrop />
          <Dialog.Positioner alignItems="center">
            <Dialog.Content width={width} maxWidth={width} borderRadius="10px">
              {children}
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      )}
    </Dialog.Context>
  )
}

function CloseOnReload({ close }: { close: () => void }) {
  const reloads = useContext(Reloads)
  const seen = useRef(reloads)
  useEffect(() => {
    if (seen.current === reloads) return
    seen.current = reloads
    close()
  })
  return null
}
