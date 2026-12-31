import { Button, Spacer, Text } from "@chakra-ui/react"
import { useId } from "react"
import { AlertBar } from "./AlertBar"
import { ScreenHeading, TopBar } from "./TopBar"

/** The whole page when the storage cannot be opened: no list, as it would look empty. */
export function BlockedStart({ failure }: { failure: "disk-full" | "blocked" }) {
  const messageId = useId()
  const off = { disabled: true, "aria-describedby": messageId, _disabled: { opacity: 0.4 } }
  return (
    <>
      <TopBar>
        <ScreenHeading takeFocus={false}>Notebooks</ScreenHeading>
        <Spacer />
        <Button variant="outline" {...off}>
          Load from file…
        </Button>
        <Button {...off}>+ New notebook</Button>
      </TopBar>
      <AlertBar tone="error" role="alert" id={messageId}>
        {failure === "disk-full" ? (
          <>
            <Text as="b">The disk is full, so the page cannot open your notebooks.</Text> Free space
            on the Mac, then reload.
          </>
        ) : (
          <>
            <Text as="b">This browser does not let the page save, so editing is off.</Text> Allow
            site data for {window.location.host} in Chrome, then reload.
          </>
        )}
      </AlertBar>
    </>
  )
}
