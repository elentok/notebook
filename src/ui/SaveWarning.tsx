import { Text } from "@chakra-ui/react"
import { AlertBar } from "./AlertBar"

export function SaveWarning() {
  return (
    <AlertBar tone="warn" role="alert">
      <Text as="b">Not saved.</Text> The browser storage is full. Delete a notebook or free space on
      the Mac. You can still print.
    </AlertBar>
  )
}
