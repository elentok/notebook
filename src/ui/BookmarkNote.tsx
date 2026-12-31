import { Text } from "@chakra-ui/react"
import { useEffect, useState } from "react"
import { AlertBar } from "./AlertBar"

let answer: Promise<boolean> | undefined

/** Asks once per load of the page, whatever mounts again. */
function askToKeep() {
  answer ??= navigator.storage.persist()
  return answer
}

/** True once Chrome has refused to keep the data. */
export function useMayBeDeleted() {
  const [refused, setRefused] = useState(false)
  useEffect(() => {
    askToKeep().then((kept) => setRefused(!kept))
  }, [])
  return refused
}

export function BookmarkNote() {
  return (
    <AlertBar tone="warn" role="note">
      <Text as="b">Chrome may delete your notebooks when the disk is nearly full.</Text> Bookmark
      this page, then reload it.
    </AlertBar>
  )
}
